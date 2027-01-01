# Loads the prepared data into the database, then stops. Run ./prepare.sh first.
FROM python:3.12-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-default-groups


FROM python:3.12-slim-trixie AS final
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
RUN useradd --system --uid 10001 --create-home app
COPY --from=build /app/.venv /app/.venv
COPY load.py /app/
COPY index /app/index
USER 10001
WORKDIR /app
CMD [".venv/bin/python", "load.py", "index"]
