"""Caméléon — adaptive product pages (Nuit de l'Info 2026 · défi Decathlon).

Run:  python server.py            (API on http://127.0.0.1:8000, serves frontend/dist if built)
      python server.py --reload   (auto-reload while developing)
"""
from __future__ import annotations

import sys
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import config, db, media
from app.api import router


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    yield


app = FastAPI(title="Caméléon API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
media.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
media.sweep_staging()  # drop half-finished agent runs from a previous process
app.mount("/media", StaticFiles(directory=media.MEDIA_DIR), name="media")

# Production: serve the built React app from the same server (single `python server.py`).
if config.FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=config.FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        file = (config.FRONTEND_DIST / path).resolve()
        if path and file.is_file() and config.FRONTEND_DIST.resolve() in file.parents:
            return FileResponse(file)
        return FileResponse(config.FRONTEND_DIST / "index.html")


if __name__ == "__main__":
    uvicorn.run(
        "server:app",
        host=config.HOST,
        port=config.PORT,
        reload="--reload" in sys.argv,
    )
