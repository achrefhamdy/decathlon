"""Runtime configuration, read from environment / backend/.env."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
load_dotenv(BACKEND_DIR / ".env")

HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8000"))
DB_PATH = Path(os.getenv("DB_PATH", str(BACKEND_DIR / "cameleon.db")))
MEDIA_DIR = Path(os.getenv("MEDIA_DIR", str(BACKEND_DIR / "media")))
SEED_DIR = Path(os.getenv("SEED_DIR", str(ROOT_DIR / "data")))
FRONTEND_DIST = Path(os.getenv("FRONTEND_DIST", str(ROOT_DIR / "frontend" / "dist")))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]

# AI defaults — the UI can override every one of these per request.
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
GLM_API_KEY = os.getenv("GLM_API_KEY", "")
GLM_BASE_URL = os.getenv("GLM_BASE_URL", "https://api.z.ai/api/paas/v4")
GLM_MODEL = os.getenv("GLM_MODEL", "glm-5.3-flashx")
OPENAI_COMPAT_URL = os.getenv("OPENAI_COMPAT_URL", "")
OPENAI_COMPAT_KEY = os.getenv("OPENAI_COMPAT_KEY", "")
OPENAI_COMPAT_MODEL = os.getenv("OPENAI_COMPAT_MODEL", "")
GLM_IMAGE_MODEL = os.getenv("GLM_IMAGE_MODEL", "cogview-4-250304")
BRAVE_API_KEY = os.getenv("BRAVE_API_KEY", "")
# Let the "Custom" provider call localhost / LAN URLs (LM Studio…). Keep 0 on a public server.
ALLOW_PRIVATE_URLS = os.getenv("ALLOW_PRIVATE_URLS", "1") == "1"
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "180"))

SECRET_KEY = os.getenv("SECRET_KEY", "")  # generated and stored in the DB when empty
TOKEN_TTL_DAYS = int(os.getenv("TOKEN_TTL_DAYS", "14"))
