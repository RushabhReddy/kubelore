"""Puts the prepared data into the database. Safe to run again: it stops if this version is already there.

Usage: POSTGRES_URL=... python load.py <folder made by build.py>
"""

import json
import os
import sys
from pathlib import Path

import numpy as np
import psycopg

TABLES = """
CREATE EXTENSION IF NOT EXISTS vector;
ALTER EXTENSION vector UPDATE;
CREATE TABLE IF NOT EXISTS data_version (version text NOT NULL, model text NOT NULL);
"""
PASSAGES = """
CREATE TABLE new_passages (
    id serial PRIMARY KEY,
    source text NOT NULL,
    title text NOT NULL,
    heading text NOT NULL,
    author text NOT NULL,
    url text NOT NULL,
    content text NOT NULL,
    embedding halfvec(384) NOT NULL,
    words tsvector GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || heading || ' ' || content)) STORED
)"""
# One index per source, so a search in one isn't crowded out by the others
INDEXES = ["CREATE INDEX ON new_passages USING gin (words)"] + [
    f"CREATE INDEX ON new_passages USING hnsw (embedding halfvec_cosine_ops) WHERE source = '{source}'"
    for source in ("docs", "stackoverflow", "failure")
]


def main(folder: str):
    data = json.loads((Path(folder) / "passages.json").read_text())
    vectors = np.load(Path(folder) / "vectors.npy")
    # A new table replaces the old one at the very end, so people can keep searching. Adding the indexes last is also
    # much quicker.
    with psycopg.connect(os.environ["POSTGRES_URL"], connect_timeout=10) as connection:
        connection.execute("SELECT pg_advisory_xact_lock(7637)")  # Only one loader at a time
        connection.execute(TABLES)
        loaded = connection.execute("SELECT version FROM data_version").fetchone()
        if loaded and loaded[0] == data["version"]:
            print("This version is already loaded")
            return
        connection.execute(PASSAGES)
        columns = "source, title, heading, author, url, content, embedding"
        with connection.cursor().copy(f"COPY new_passages ({columns}) FROM STDIN") as copy:
            for passage, vector in zip(data["passages"], vectors, strict=True):
                copy.write_row((*passage, "[" + ",".join(f"{x:.5f}" for x in vector) + "]"))
        for index in INDEXES:
            connection.execute(index)
        connection.execute("ANALYZE new_passages")  # So that searches use the indexes straight away
        connection.execute("DROP TABLE IF EXISTS passages")
        connection.execute("ALTER TABLE new_passages RENAME TO passages")
        connection.execute("DELETE FROM data_version")
        connection.execute("INSERT INTO data_version VALUES (%s, %s)", (data["version"], data["model"]))
        print(f"Loaded {len(vectors)} passages")


if __name__ == "__main__":
    main(sys.argv[1])
