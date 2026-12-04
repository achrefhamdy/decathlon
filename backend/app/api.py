"""HTTP API (mounted under /api)."""
from __future__ import annotations

import json
import re
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from . import auth, config, db, llm, media, profiler, spec
from .auth import Caller, caller
from .normalize import looks_like_product, normalize

router = APIRouter(prefix="/api")
MAX_UPLOAD_BYTES = 6 * 1024 * 1024
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ------------------------------------------------------------------ helpers

def _load(pid: str, who: Caller) -> tuple[dict, dict]:
    row = db.get_product(pid)
    if not row or (row["owner"] is not None and row["owner"] != who.owner):
        raise HTTPException(404, "Product not found")
    product = normalize(json.loads(row["data_json"]), row["id"], row["source"])
    product["mine"] = row["owner"] is not None
    return product, profiler.profile(product)


def _with_era(raw: dict, owner: str) -> dict:
    """New products rotate through the five museum rooms so two in a row never share a style."""
    if raw.get("_era") not in spec.ERAS:
        mine = sum(1 for r in db.list_products(owner) if r["owner"] == owner)
        raw["_era"] = spec.ERAS[mine % len(spec.ERAS)]
    return raw


def _summary(product: dict, prof: dict) -> dict:
    m = product["models"][0] if product["models"] else {}
    return {
        "id": product["id"], "source": product["source"], "generated": product["generated"], "mine": product["mine"],
        "title": product["title"], "brand": product["brand"], "nature": product["nature"],
        "price": product["price"], "rating": product["rating"],
        "image": (m.get("images") or [None])[0], "colorHex": m.get("colorHex"),
        "colors": [x["colorHex"] for x in product["models"]],
        "archetype": prof["archetype"], "era": spec.era_for(product), "theme": prof["theme"], "priceTier": prof["priceTier"],
        "technicality": prof["technicality"],
    }


# ------------------------------------------------------------------ meta

@router.get("/health")
def health() -> dict:
    return {"ok": True}


@router.get("/ai/defaults")
def ai_defaults() -> dict:
    """What the server can do without user-provided keys (keys themselves are never returned)."""
    return {
        "ollama": {"baseUrl": config.OLLAMA_URL, "model": config.OLLAMA_MODEL},
        "glm": {"baseUrl": config.GLM_BASE_URL, "model": config.GLM_MODEL, "serverKey": bool(config.GLM_API_KEY), "imageModel": config.GLM_IMAGE_MODEL},
        "brave": {"serverKey": bool(config.BRAVE_API_KEY)},
        "openai": {"baseUrl": config.OPENAI_COMPAT_URL, "model": config.OPENAI_COMPAT_MODEL, "serverKey": bool(config.OPENAI_COMPAT_KEY)},
    }


@router.get("/ai/ollama-models")
async def ollama_models() -> dict:
    try:
        return {"models": await llm.ollama_models(config.OLLAMA_URL)}
    except Exception as e:  # noqa: BLE001 — surface any connection problem to the settings UI
        raise HTTPException(502, f"Ollama unreachable: {type(e).__name__}") from e


@router.post("/ai/models")
async def ai_models(cfg: llm.AIConfig) -> dict:
    """List the models an OpenAI-compatible endpoint exposes for this key (GET {baseUrl}/models)."""
    try:
        c = llm.resolve(cfg)
    except llm.LLMError as e:
        raise HTTPException(422, str(e)) from e
    if c.provider == "ollama":
        return {"models": await llm.ollama_models(c.baseUrl)}
    if not c.baseUrl:
        raise HTTPException(422, "Base URL missing")
    headers = {"Authorization": f"Bearer {c.apiKey}"} if c.apiKey else {}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(f"{c.baseUrl}/models", headers=headers)
            r.raise_for_status()
            data = r.json()
    except httpx.HTTPStatusError as e:
        raise HTTPException(502, f"{e.response.status_code}: {e.response.text[:160]}") from e
    except (httpx.HTTPError, ValueError) as e:
        raise HTTPException(502, f"Endpoint unreachable: {type(e).__name__}") from e
    items = data.get("data") or data.get("models") or []
    ids = sorted({(m.get("id") or m.get("name") or "").removeprefix("models/") for m in items if isinstance(m, dict)} - {""})
    return {"models": ids[:300]}


@router.post("/ai/test")
async def ai_test(cfg: llm.AIConfig) -> dict:
    try:
        return await llm.test(cfg)
    except llm.LLMError as e:
        raise HTTPException(502, str(e)) from e


# ------------------------------------------------------------------ auth

class Credentials(BaseModel):
    email: str
    password: str = Field(min_length=6, max_length=200)
    name: str | None = None


def _session(uid: str, who: Caller) -> dict:
    claimed = db.claim_anon_products(who.client_id, uid) if who.client_id else 0
    u = db.user_by_id(uid)
    return {
        "token": auth.make_token(uid),
        "user": {"id": u["id"], "email": u["email"], "name": u["name"], "settings": json.loads(u["settings_json"])},
        "claimed": claimed,
    }


@router.post("/auth/register")
def register(body: Credentials, who: Caller = Depends(caller)) -> dict:
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(422, "Invalid email")
    if db.user_by_email(email):
        raise HTTPException(409, "An account already exists for this email")
    pw_hash, salt = auth.hash_password(body.password)
    uid = db.create_user(email, (body.name or email.split("@")[0]).strip()[:60], pw_hash, salt)
    return _session(uid, who)


@router.post("/auth/login")
def login(body: Credentials, who: Caller = Depends(caller)) -> dict:
    u = db.user_by_email(body.email.strip().lower())
    if not u or not auth.verify_password(body.password, u["pw_hash"], u["salt"]):
        raise HTTPException(401, "Wrong email or password")
    return _session(u["id"], who)


@router.get("/me")
def me(who: Caller = Depends(caller)) -> dict:
    uid = auth.require_user(who)
    u = db.user_by_id(uid)
    return {"id": u["id"], "email": u["email"], "name": u["name"], "settings": json.loads(u["settings_json"])}


@router.put("/me/settings")
def save_settings(settings: dict[str, Any], who: Caller = Depends(caller)) -> dict:
    uid = auth.require_user(who)
    if len(json.dumps(settings)) > 20_000:
        raise HTTPException(413, "Settings too large")
    db.save_user_settings(uid, settings)
    return {"ok": True}


# ------------------------------------------------------------------ products

@router.get("/products")
def list_products(who: Caller = Depends(caller)) -> list[dict]:
    out = []
    for row in db.list_products(who.owner):
        try:
            p = normalize(json.loads(row["data_json"]), row["id"], row["source"])
            p["mine"] = row["owner"] is not None
            out.append(_summary(p, profiler.profile(p)))
        except Exception:  # noqa: BLE001 — one broken upload must not break the gallery
            continue
    return out


@router.get("/products/{pid}")
def get_product(pid: str, who: Caller = Depends(caller)) -> dict:
    product, prof = _load(pid, who)
    return {"product": product, "profile": prof}


@router.get("/products/{pid}/raw")
def get_raw(pid: str, who: Caller = Depends(caller)) -> Any:
    _load(pid, who)
    return json.loads(db.get_product(pid)["data_json"])


@router.post("/products")
async def upload_product(request: Request, who: Caller = Depends(caller)) -> dict:
    if not who.owner:
        raise HTTPException(400, "Missing X-Client-Id header")
    body = await request.body()
    if len(body) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File too large (max 6 MB)")
    try:
        raw = json.loads(body)
    except json.JSONDecodeError as e:
        raise HTTPException(422, f"Invalid JSON: {e.msg} (line {e.lineno})") from e
    if error := looks_like_product(raw):
        raise HTTPException(422, error)
    raw.pop("_generated", None)
    pid = db.insert_product(who.owner, "upload", _with_era(raw, who.owner))
    product, prof = _load(pid, who)
    return _summary(product, prof)


class GenerateBody(BaseModel):
    prompt: str = Field(min_length=3, max_length=600)
    lang: str = "fr"
    ai: llm.AIConfig


@router.post("/products/generate")
async def generate(body: GenerateBody, who: Caller = Depends(caller)) -> dict:
    if not who.owner:
        raise HTTPException(400, "Missing X-Client-Id header")
    try:
        raw, meta = await spec.generate_product(body.prompt, body.lang, body.ai)
    except llm.LLMError as e:
        raise HTTPException(502, str(e)) from e
    pid = db.insert_product(who.owner, "generated", _with_era(raw, who.owner))
    product, prof = _load(pid, who)
    return {**_summary(product, prof), "ai": meta}


@router.delete("/products/{pid}")
def delete(pid: str, who: Caller = Depends(caller)) -> dict:
    if not who.owner or not db.delete_product(pid, who.owner):
        raise HTTPException(404, "Not found or not yours")
    media.remove(pid)
    return {"ok": True}


class MediaBody(BaseModel):
    ai: llm.AIConfig = Field(default_factory=llm.AIConfig)
    images: media.ImageConfig = Field(default_factory=media.ImageConfig)


def _own_raw(pid: str, who: Caller) -> dict:
    row = db.get_product(pid)
    if not row or row["owner"] is None or row["owner"] != who.owner:
        raise HTTPException(404, "Only your own uploaded or generated products can get new images")
    return json.loads(row["data_json"])


def _agent_stream(pid: str, raw: dict, events) -> StreamingResponse:
    async def stream():
        try:
            async for e in events:
                if e["type"] == "attached":
                    db.update_product_data(pid, raw)
                yield json.dumps(e, ensure_ascii=False) + "\n"
        except Exception as e:  # noqa: BLE001 — report instead of cutting the stream
            yield json.dumps(media.ev("error", message=f"{type(e).__name__}: {e}"[:200])) + "\n"
            yield json.dumps(media.ev("done", ok=False, count=0)) + "\n"

    return StreamingResponse(stream(), media_type="application/x-ndjson", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/products/{pid}/media")
async def media_agent(pid: str, body: MediaBody, who: Caller = Depends(caller)) -> StreamingResponse:
    raw = _own_raw(pid, who)
    return _agent_stream(pid, raw, media.run(pid, raw, body.ai, body.images))


@router.post("/products/{pid}/media/import")
async def media_import(pid: str, body: media.ImportBody, who: Caller = Depends(caller)) -> StreamingResponse:
    """Photos clipped by the user's own browser (Decathlon page) or dropped from their computer."""
    raw = _own_raw(pid, who)
    return _agent_stream(pid, raw, media.run_import(pid, raw, body))


class ClipBody(spec.Clip):
    lang: str = "fr"
    ai: llm.AIConfig = Field(default_factory=llm.AIConfig)


@router.post("/products/clip")
async def clip(body: ClipBody, who: Caller = Depends(caller)) -> dict:
    if not who.owner:
        raise HTTPException(400, "Missing X-Client-Id header")
    raw, meta = await spec.clip_product(body, body.lang, body.ai)
    pid = db.insert_product(who.owner, "clip", _with_era(raw, who.owner))
    product, prof = _load(pid, who)
    return {**_summary(product, prof), "ai": meta}


class SpecBody(BaseModel):
    persona: str = "auto"
    lang: str = "fr"
    ai: llm.AIConfig = Field(default_factory=llm.AIConfig)
    force: bool = False


@router.post("/products/{pid}/spec")
async def page_spec(pid: str, body: SpecBody, who: Caller = Depends(caller)) -> dict:
    product, prof = _load(pid, who)
    persona = body.persona if body.persona in spec.PERSONAS else "auto"
    lang = body.lang if body.lang in ("fr", "en") else "fr"

    if body.ai.provider == "none":
        return {"spec": spec.rules_spec(product, prof, persona, lang), "cached": False}

    try:
        engine = llm.engine_id(llm.resolve(body.ai))
        if not body.force and (cached := db.get_spec(pid, persona, lang, engine)):
            return {"spec": cached, "cached": True}
        result = await spec.ai_spec(product, prof, persona, lang, body.ai)
    except llm.LLMError as e:
        fallback = spec.rules_spec(product, prof, persona, lang)
        fallback["aiError"] = str(e)
        return {"spec": fallback, "cached": False}
    db.put_spec(pid, persona, lang, engine, result)
    return {"spec": result, "cached": False}


@router.delete("/cache/specs")
def clear_cache(who: Caller = Depends(caller)) -> dict:
    return {"deleted": db.clear_specs(who.owner)}
