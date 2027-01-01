# The official Kubernetes schemas, to check YAML with
FROM alpine/git:2.52.0 AS schemas
ARG SCHEMAS_COMMIT=d1c4696e4196b30341bd6831f1eaead0585ce936
ARG KUBERNETES_VERSION=1.38.0
WORKDIR /src
RUN git init -q && git remote add origin https://github.com/yannh/kubernetes-json-schema && \
    git sparse-checkout set --no-cone "/v$KUBERNETES_VERSION-standalone-strict/" && \
    git fetch -q --depth 1 --filter=blob:none origin "$SCHEMAS_COMMIT" && git checkout -q FETCH_HEAD && \
    mv "v$KUBERNETES_VERSION-standalone-strict" /schemas && test -f /schemas/deployment-apps-v1.json


FROM python:3.12-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never FASTEMBED_CACHE_PATH=/data/model
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --no-install-project
# Included, so containers start without downloading it
RUN .venv/bin/python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5')" && \
    chmod -R a+rX /data/model
COPY src ./src


FROM python:3.12-slim-trixie
# Security fixes released since the base image was published
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
# A fixed number, so Kubernetes can confirm that it isn't root
RUN useradd --system --uid 10001 --create-home app
COPY --from=ghcr.io/yannh/kubeconform:v0.8.0 /kubeconform /usr/local/bin/
COPY --from=schemas /schemas /data/schemas
COPY --from=build /data/model /data/model
COPY --from=build /app /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONPATH=/app/src PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    FASTEMBED_CACHE_PATH=/data/model HF_HUB_OFFLINE=1
USER 10001
EXPOSE 8000
CMD ["uvicorn", "kubelore.app:app", "--host", "0.0.0.0", "--port", "8000"]
