FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS ui-build

WORKDIR /build/ui
COPY ui/package.json ui/pnpm-lock.yaml ui/pnpm-workspace.yaml ./
RUN npm install --global --ignore-scripts pnpm@11.25.0 \
    && pnpm install --frozen-lockfile --ignore-scripts
COPY ui/ ./
RUN npm_config_ignore_scripts=true pnpm run build

FROM python:3.12-slim@sha256:d348349087e79cfc52b4a3eda389c62ff9cee8f71f01cafb9e0f4e3e7eb70c14

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    LEGALFLOW_AUTOMATION=0
WORKDIR /app

COPY requirements.txt ./
# Seed the empty named volume with the non-root data directory permissions.
RUN python -m pip install --no-cache-dir -r requirements.txt \
    && install -d -m 0750 -o 10001 -g 10001 /data \
    && install -m 0444 /dev/null /data/.keep

COPY src/ ./src/
COPY examples/cases.json ./examples/cases.json
COPY --from=ui-build /build/ui/dist/ ./ui/dist/

USER 10001:10001
EXPOSE 8726
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
    CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:8726/', timeout=2).close()"]
CMD ["python", "-m", "uvicorn", "src.api:app", "--host", "0.0.0.0", "--port", "8726", "--no-proxy-headers"]
