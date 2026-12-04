# ---- 1. build the React app ------------------------------------------------
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- 2. FastAPI server that also serves the built app ---------------------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    HOST=127.0.0.1 PORT=1301 \
    DB_PATH=/data/cameleon.db MEDIA_DIR=/data/media \
    ALLOW_PRIVATE_URLS=0
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY data/ /app/data/
COPY --from=web /web/dist /app/frontend/dist
RUN useradd --system --uid 10001 cameleon && mkdir -p /data/media && chown -R cameleon /data
USER cameleon
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD python -c "import os,urllib.request;urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/api/ai/defaults',timeout=4)"
CMD ["python", "server.py"]
