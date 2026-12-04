"""Image agent: understand a product → plan a shot list → find or generate images → attach them.

Sources (Decathlon product pages sit behind a Cloudflare bot challenge, so the server never scrapes them;
the user's own browser clips them instead — see `run_import` and the frontend clipper bookmarklet):
  * glm       — CogView studio shots generated to order (angles + part close-ups); uses the GLM key
  * brave     — Brave Image Search API, kept only results hosted on Decathlon's media CDN
  * openverse — openly-licensed photos (no key), credited
Every step is yielded as an event so the UI can show the agent working live.
"""
from __future__ import annotations

import asyncio
import base64
import binascii
import json
import re
import shutil
import time
from pathlib import Path
from typing import Any, AsyncIterator
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field

from . import config, llm, net

MEDIA_DIR = config.MEDIA_DIR
MAX_BYTES = 10 * 1024 * 1024
UA = "cameleon-hackathon/1.0 (Nuit de l'Info 2026 project)"


class ImageConfig(BaseModel):
    source: str = "auto"              # auto | glm | brave | openverse
    count: int = Field(default=6, ge=2, le=12)
    glmBaseUrl: str | None = None
    glmModel: str | None = None       # cogview-3-flash (free) | cogview-4-250304 …
    braveKey: str | None = None


class Shot(BaseModel):
    label: str
    view: str                          # english, used in generation prompts
    part: str | None = None


class Plan(BaseModel):
    subject: str                       # english description of the product
    query: str                         # search query
    color: str = ""
    shots: list[Shot] = Field(default_factory=list)


def ev(kind: str, **data: Any) -> dict:
    return {"type": kind, "t": round(time.time(), 2), **data}


# ------------------------------------------------------------------ 1. understand

def heuristic_plan(raw: dict) -> Plan:
    model = (raw.get("models") or [{}])[0]
    color = ((model.get("colors") or [{}])[0]).get("colorLabel", "")
    subject = raw.get("natureLabel") or model.get("webLabel") or "sports product"
    parts = [f.get("functionalityTitle", "") for f in raw.get("functionalities", [])][:2]
    shots = [
        Shot(label="Vue d'ensemble", view="three-quarter front view, whole product"),
        Shot(label="Profil", view="side view, whole product"),
        Shot(label="Arrière", view="three-quarter rear view, whole product"),
        Shot(label="Dessus", view="top-down view, whole product"),
    ] + [Shot(label=p.capitalize(), view="close-up detail", part=p) for p in parts if p]
    return Plan(subject=subject, query=subject, color=color, shots=shots)


async def understand(raw: dict, ai: llm.AIConfig) -> tuple[Plan, str]:
    base = heuristic_plan(raw)
    if ai.provider == "none":
        return base, "rules"
    facts = {
        "title": (raw.get("models") or [{}])[0].get("webLabel"), "nature": raw.get("natureLabel"),
        "brand": raw.get("brandLabel"), "catchline": raw.get("catchline"),
        "features": [f.get("functionalityTitle") for f in raw.get("functionalities", [])][:10],
        "colors": [((m.get("colors") or [{}])[0]).get("colorLabel") for m in raw.get("models", [])],
    }
    system = "You are a product photographer's assistant. Answer with one JSON object only."
    user = json.dumps({
        "task": "Identify exactly what this product is and plan an e-commerce photo shoot.",
        "product": facts,
        "output": {
            "subject": "precise english noun phrase, e.g. 'inflatable two-person kayak'",
            "query": "short english image-search query for this product type",
            "color": "main colour in english",
            "shots": [{"label": "short French caption", "view": "camera angle in english", "part": "english part name for close-ups, or null"}],
        },
        "guidance": "4 whole-product angles (three-quarter front, side, rear, top) then 2-4 close-ups of the parts that matter most for this product (e.g. wheel, saddle, paddle, valve).",
    }, ensure_ascii=False)
    try:
        data, meta = await llm.chat_json(ai, system, user)
        plan = Plan.model_validate(data)
        if not plan.shots:
            plan.shots = base.shots
        return plan, meta["model"]
    except (llm.LLMError, ValueError):
        return base, "rules"


# ------------------------------------------------------------------ helpers

_public_host = net.public_host


async def download(client: httpx.AsyncClient, url: str, dest_stem: Path) -> str | None:
    if not await asyncio.to_thread(_public_host, url):
        return None
    try:
        async with client.stream("GET", url, follow_redirects=True, headers={"User-Agent": UA}) as r:
            ctype = r.headers.get("content-type", "").split(";")[0]
            if r.status_code != 200 or not ctype.startswith("image/"):
                return None
            ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/avif": ".avif", "image/gif": ".gif"}.get(ctype)
            if not ext:
                return None
            buf = bytearray()
            async for chunk in r.aiter_bytes():
                buf += chunk
                if len(buf) > MAX_BYTES:
                    return None
        path = dest_stem.with_suffix(ext)
        path.write_bytes(bytes(buf))
        return path.name
    except httpx.HTTPError:
        return None


def resolve_source(cfg: ImageConfig) -> str:
    if cfg.source != "auto":
        return cfg.source
    if config.GLM_API_KEY:
        return "glm"
    if cfg.braveKey or config.BRAVE_API_KEY:
        return "brave"
    return "openverse"


# ------------------------------------------------------------------ 2. sources

async def from_glm(plan: Plan, cfg: ImageConfig, pid: str, client: httpx.AsyncClient) -> AsyncIterator[dict]:
    key = config.GLM_API_KEY          # server-side only — never accepted from the browser
    if not key:
        yield ev("error", message="GLM_API_KEY is not set on the server (backend/.env)")
        return
    base = llm.zai_url(cfg.glmBaseUrl)
    model = cfg.glmModel or config.GLM_IMAGE_MODEL
    out = MEDIA_DIR / f"{pid}.tmp"
    style = "professional e-commerce studio packshot, plain light grey seamless background, soft natural shadow, sharp focus, high detail, no text, no watermark, no logo"
    sem = asyncio.Semaphore(2)

    async def one(i: int, shot: Shot) -> dict:
        what = f"close-up detail of the {shot.part} of a {plan.color} {plan.subject}" if shot.part else f"{shot.view} of a {plan.color} {plan.subject}"
        prompt = f"{what}, {style}"
        async with sem:
            try:
                r = await client.post(f"{base}/images/generations", headers={"Authorization": f"Bearer {key}"},
                                      json={"model": model, "prompt": prompt, "size": "1024x1024"}, timeout=120)
                r.raise_for_status()
                url = r.json()["data"][0]["url"]
            except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
                detail = e.response.text[:160] if isinstance(e, httpx.HTTPStatusError) else type(e).__name__
                return ev("skip", index=i, label=shot.label, reason=f"generation failed: {detail}")
        name = await download(client, url, out / f"{i:02d}")
        if not name:
            return ev("skip", index=i, label=shot.label, reason="download failed")
        return ev("image", index=i, label=shot.label, url=f"/media/{pid}.tmp/{name}",
                  credit={"source": f"AI · {model}", "license": "AI-generated visual"})

    yield ev("step", key="generate", detail=f"{model} · {len(plan.shots[:cfg.count])} shots")
    tasks = [asyncio.create_task(one(i, s)) for i, s in enumerate(plan.shots[:cfg.count])]
    for fut in asyncio.as_completed(tasks):
        yield await fut


async def from_brave(plan: Plan, cfg: ImageConfig, pid: str, client: httpx.AsyncClient) -> AsyncIterator[dict]:
    key = cfg.braveKey or config.BRAVE_API_KEY
    if not key:
        yield ev("error", message="Brave Search API key missing — Settings → Images")
        return
    seen: set[str] = set()
    found = 0
    for q in (f"{plan.query} decathlon", f"{plan.subject} decathlon"):
        yield ev("step", key="search", detail=q)
        try:
            r = await client.get("https://api.search.brave.com/res/v1/images/search",
                                 params={"q": q, "count": 60, "safesearch": "strict"},
                                 headers={"Accept": "application/json", "X-Subscription-Token": key}, timeout=20)
            r.raise_for_status()
            results = r.json().get("results", [])
        except (httpx.HTTPError, ValueError) as e:
            yield ev("error", message=f"Brave search failed: {type(e).__name__}")
            return
        for res in results:
            url = (res.get("properties") or {}).get("url", "")
            if "mediadecathlon.com" not in url:
                continue          # official Decathlon media only
            clean = url.split("?")[0]
            if clean in seen:
                continue
            seen.add(clean)
            yield ev("image", index=found, label=(res.get("title") or plan.subject)[:60], url=clean,
                     credit={"source": "Decathlon media (similar product)", "license": "© Decathlon", "page": res.get("url")})
            found += 1
            if found >= cfg.count:
                return
    if not found:
        yield ev("error", message="No Decathlon-hosted images found for this query")


async def from_openverse(plan: Plan, cfg: ImageConfig, pid: str, client: httpx.AsyncClient) -> AsyncIterator[dict]:
    yield ev("step", key="search", detail=f"openverse · {plan.query}")
    try:
        r = await client.get("https://api.openverse.org/v1/images/", headers={"User-Agent": UA}, timeout=25,
                             params={"q": plan.query, "page_size": 20, "license_type": "commercial"})
        r.raise_for_status()
        results = r.json().get("results", [])
    except (httpx.HTTPError, ValueError) as e:
        yield ev("error", message=f"Openverse search failed: {type(e).__name__}")
        return
    results = [x for x in results if (x.get("width") or 0) >= 600]
    out = MEDIA_DIR / f"{pid}.tmp"
    got = 0
    for res in results:
        if got >= cfg.count:
            break
        yield ev("step", key="download", detail=urlparse(res["url"]).hostname)
        name = await download(client, res["url"], out / f"{got:02d}")
        if not name:
            continue
        yield ev("image", index=got, label=(res.get("title") or plan.subject)[:60], url=f"/media/{pid}.tmp/{name}",
                 credit={"source": res.get("creator") or "Openverse", "license": f"CC {res.get('license', '').upper()} {res.get('license_version') or ''}".strip(),
                         "page": res.get("foreign_landing_url")})
        got += 1
    if not got:
        yield ev("error", message="No usable openly-licensed images found")


SOURCES = {"glm": from_glm, "brave": from_brave, "openverse": from_openverse}


# ------------------------------------------------------------------ 3. orchestrate

async def run(pid: str, raw: dict, ai: llm.AIConfig, cfg: ImageConfig) -> AsyncIterator[dict]:
    source = resolve_source(cfg)
    yield ev("step", key="understand", detail=raw.get("natureLabel") or (raw.get("models") or [{}])[0].get("webLabel", ""))
    plan, by = await understand(raw, ai)
    yield ev("plan", subject=plan.subject, query=plan.query, color=plan.color, by=by,
             shots=[s.model_dump() for s in plan.shots[:cfg.count]], source=source)

    _stage(pid)

    images: list[dict] = []
    async with httpx.AsyncClient(timeout=30) as client:
        async for e in SOURCES[source](plan, cfg, pid, client):
            if e["type"] == "image":
                images.append({"url": e["url"], "label": e["label"], "credit": e["credit"], "index": e["index"]})
            yield e
    for e in _finalize(pid, raw, images, source, plan.subject):
        yield e


def _stage(pid: str) -> Path:
    """Fresh staging dir; the product's current images survive a failed run."""
    staging = MEDIA_DIR / f"{pid}.tmp"
    shutil.rmtree(staging, ignore_errors=True)
    staging.mkdir(parents=True, exist_ok=True)
    return staging


def _finalize(pid: str, raw: dict, images: list[dict], source: str, subject: str) -> list[dict]:
    staging = MEDIA_DIR / f"{pid}.tmp"
    images.sort(key=lambda x: x["index"])
    if not images:
        shutil.rmtree(staging, ignore_errors=True)
        return [ev("done", ok=False, count=0)]
    final = MEDIA_DIR / pid
    shutil.rmtree(final, ignore_errors=True)
    staging.rename(final)
    for i in images:
        i["url"] = i["url"].replace(f"/media/{pid}.tmp/", f"/media/{pid}/")
    attach(raw, images, source, subject)
    return [ev("attached", count=len(images), images=[{"url": i["url"], "label": i["label"]} for i in images]),
            ev("done", ok=True, count=len(images))]


def attach(raw: dict, images: list[dict], source: str, subject: str) -> None:
    items = [{"url": i["url"], "media": {"label": i["label"]}, "credit": i["credit"]} for i in images]
    for m in raw.get("models", []):
        m.setdefault("medias", {}).setdefault("images", {})["product"] = items
    raw["_media"] = {"source": source, "subject": subject, "at": time.time()}


# ------------------------------------------------------------------ 4. import (clipped by the user's browser)

class ImportItem(BaseModel):
    label: str = ""
    url: str | None = None             # remote image (e.g. Decathlon media CDN) — downloaded server-side
    data: str | None = None            # data:image/...;base64,… — bytes the browser already fetched


class ImportBody(BaseModel):
    items: list[ImportItem] = Field(min_length=1, max_length=16)
    source: str = "decathlon"          # decathlon | upload
    page: str | None = None            # product page the photos were clipped from (credit link)


MAGIC = ((b"\xff\xd8\xff", ".jpg"), (b"\x89PNG", ".png"), (b"GIF8", ".gif"))


def _sniff(buf: bytes) -> str | None:
    for sig, ext in MAGIC:
        if buf.startswith(sig):
            return ext
    if buf[:4] == b"RIFF" and buf[8:12] == b"WEBP":
        return ".webp"
    if buf[4:12] in (b"ftypavif", b"ftypavis"):
        return ".avif"
    return None


def hi_res(url: str) -> str:
    """Decathlon's media CDN resizes on the fly — ask for a large rendition."""
    if "mediadecathlon.com" in url:
        return url.split("?")[0] + "?format=auto&quality=85&f=1400x1400"
    return url


async def run_import(pid: str, raw: dict, body: ImportBody) -> AsyncIterator[dict]:
    title = (raw.get("models") or [{}])[0].get("webLabel") or raw.get("natureLabel") or ""
    host = urlparse(body.page).hostname if body.page else None
    yield ev("step", key="understand", detail=host or body.source)
    labels = [it.label.strip()[:60] or f"Photo {i + 1}" for i, it in enumerate(body.items)]
    yield ev("plan", subject=title, query="", color="", by=host or body.source, source=body.source,
             shots=[{"label": lb, "view": "", "part": None} for lb in labels])
    out = _stage(pid)
    credit = ({"source": "Decathlon", "license": "© Decathlon", "page": body.page} if body.source == "decathlon"
              else {"source": "Uploaded", "license": "user upload"})
    images: list[dict] = []
    async with httpx.AsyncClient(timeout=30) as client:
        for i, it in enumerate(body.items):
            name = None
            if it.data and it.data.startswith("data:") and "," in it.data:
                try:
                    buf = base64.b64decode(it.data.split(",", 1)[1], validate=False)
                except (ValueError, binascii.Error):
                    buf = b""
                ext = _sniff(buf[:16]) if 0 < len(buf) <= MAX_BYTES else None
                if ext:
                    (out / f"{i:02d}{ext}").write_bytes(buf)
                    name = f"{i:02d}{ext}"
            elif it.url:
                url = hi_res(it.url)
                yield ev("step", key="download", detail=urlparse(url).hostname or url[:40])
                name = await download(client, url, out / f"{i:02d}")
            if not name:
                yield ev("skip", index=i, label=labels[i], reason="unreadable or blocked image")
                continue
            img = {"index": i, "label": labels[i], "url": f"/media/{pid}.tmp/{name}", "credit": credit}
            images.append(img)
            yield ev("image", **img)
    for e in _finalize(pid, raw, images, body.source, title):
        yield e


def remove(pid: str) -> None:
    shutil.rmtree(MEDIA_DIR / pid, ignore_errors=True)
    shutil.rmtree(MEDIA_DIR / f"{pid}.tmp", ignore_errors=True)


def sweep_staging() -> None:
    """Remove leftover <pid>.tmp staging dirs (runs interrupted by a disconnect or restart)."""
    for d in MEDIA_DIR.glob("*.tmp"):
        shutil.rmtree(d, ignore_errors=True)
