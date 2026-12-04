"""One interface, several LLM backends: Ollama (local), GLM (Zhipu / Z.ai), any OpenAI-compatible API.

Every call asks for JSON and parses defensively — small local models often wrap JSON in
prose or code fences.
"""
from __future__ import annotations

import json
import re
import time
from typing import Any, Literal

import httpx
from pydantic import BaseModel

from . import config, net

Provider = Literal["none", "ollama", "glm", "openai"]


class AIConfig(BaseModel):
    provider: Provider = "none"
    baseUrl: str | None = None
    model: str | None = None
    apiKey: str | None = None
    temperature: float = 0.5


class LLMError(Exception):
    pass


ZAI_URLS = {
    "https://api.z.ai/api/paas/v4",
    "https://api.z.ai/api/coding/paas/v4",
    "https://open.bigmodel.cn/api/paas/v4",
}


def zai_url(url: str | None) -> str:
    """Only the official Z.ai / BigModel endpoints may receive the server's GLM key."""
    u = (url or "").strip().rstrip("/")
    return u if u in ZAI_URLS else config.GLM_BASE_URL.rstrip("/")


def resolve(cfg: AIConfig) -> AIConfig:
    """Fill blanks with server-side defaults. Server keys are never sent to a URL chosen by the browser."""
    c = cfg.model_copy()
    url = (c.baseUrl or "").strip().rstrip("/")
    if c.provider == "ollama":
        c.baseUrl = config.OLLAMA_URL               # the server's own Ollama — not configurable from the browser
        c.model = c.model or config.OLLAMA_MODEL
        c.apiKey = None
    elif c.provider == "glm":
        c.baseUrl = zai_url(url)
        c.model = c.model or config.GLM_MODEL
        c.apiKey = config.GLM_API_KEY               # server-side only, any key from the browser is ignored
    elif c.provider == "openai":
        server = config.OPENAI_COMPAT_URL.rstrip("/")
        if not url or url == server:
            c.baseUrl = server
            c.apiKey = c.apiKey or config.OPENAI_COMPAT_KEY
        else:                                       # the visitor's own provider: their own key, public hosts only
            if not config.ALLOW_PRIVATE_URLS and not net.public_host(url):
                raise LLMError("This base URL is not allowed on this server (private or local address)")
            c.baseUrl = url
        c.model = c.model or config.OPENAI_COMPAT_MODEL
    return c


def engine_id(cfg: AIConfig) -> str:
    return "rules" if cfg.provider == "none" else f"{cfg.provider}:{cfg.model}"


def extract_json(text: str) -> Any:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        try:
            return json.loads(text[start:end + 1])
        except json.JSONDecodeError as e:
            raise LLMError(f"Model returned invalid JSON: {e}") from e
    raise LLMError("Model did not return JSON")


async def chat_json(cfg: AIConfig, system: str, user: str, schema: dict | None = None) -> tuple[Any, dict]:
    c = resolve(cfg)
    if c.provider == "none":
        raise LLMError("No AI provider selected")
    if not c.baseUrl or not c.model:
        raise LLMError(f"{c.provider}: base URL and model are required")
    if c.provider in ("glm", "openai") and not c.apiKey:
        raise LLMError(f"{c.provider}: API key missing (Settings → AI, or backend/.env)")

    messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=config.LLM_TIMEOUT) as client:
        try:
            if c.provider == "ollama":
                body = {
                    "model": c.model, "messages": messages, "stream": False,
                    "format": schema or "json", "options": {"temperature": c.temperature},
                }
                r = await client.post(f"{c.baseUrl}/api/chat", json=body)
                if r.status_code == 400 and schema:  # older Ollama: only format="json"
                    body["format"] = "json"
                    r = await client.post(f"{c.baseUrl}/api/chat", json=body)
                r.raise_for_status()
                content = r.json()["message"]["content"]
            else:
                body: dict[str, Any] = {
                    "model": c.model, "messages": messages, "temperature": c.temperature,
                    "response_format": {"type": "json_object"},
                }
                if c.provider == "glm":
                    body["thinking"] = {"type": "disabled"}  # faster, we only need JSON
                headers = {"Authorization": f"Bearer {c.apiKey}"}
                r = await client.post(f"{c.baseUrl}/chat/completions", json=body, headers=headers)
                if r.status_code == 400:  # some servers reject response_format / thinking
                    body.pop("response_format", None)
                    body.pop("thinking", None)
                    r = await client.post(f"{c.baseUrl}/chat/completions", json=body, headers=headers)
                r.raise_for_status()
                content = r.json()["choices"][0]["message"]["content"]
        except httpx.HTTPStatusError as e:
            raise LLMError(f"{c.provider} HTTP {e.response.status_code}: {e.response.text[:300]}") from e
        except httpx.HTTPError as e:
            raise LLMError(f"{c.provider} unreachable at {c.baseUrl}: {type(e).__name__}") from e
        except (KeyError, IndexError, ValueError) as e:
            raise LLMError(f"{c.provider}: unexpected response shape") from e

    meta = {"provider": c.provider, "model": c.model, "ms": int((time.perf_counter() - t0) * 1000)}
    return extract_json(content), meta


async def test(cfg: AIConfig) -> dict:
    data, meta = await chat_json(
        cfg, "You answer with JSON only.",
        'Reply exactly with {"ok": true, "sport": "<one random sport in one word>"}',
    )
    return {**meta, "reply": data}


async def ollama_models(base_url: str | None) -> list[str]:
    base = (base_url or config.OLLAMA_URL).rstrip("/")
    async with httpx.AsyncClient(timeout=5) as client:
        r = await client.get(f"{base}/api/tags")
        r.raise_for_status()
        names = [m["name"] for m in r.json().get("models", [])]
    # embedding models cannot chat
    return [n for n in names if not any(k in n for k in ("embed", "bge-", "nomic"))]
