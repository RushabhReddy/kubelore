# Postgres with pgvector, plus security fixes released since the image was published.
# It stays on Debian bookworm: another release sorts text differently, which would break existing indexes.
FROM pgvector/pgvector:1.0.0-pg17-bookworm@sha256:0a878d7e36210c23fc5a08d526a399a0c27726ac33e739e3dbfc78f5dea106ba AS final
# gosu only switches from root to postgres, and this already starts as postgres
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* /usr/local/bin/gosu
USER postgres
