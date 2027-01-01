import json
import logging

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from kubelore.config import config
from kubelore.embeddings import MODEL, embed_question

logger = logging.getLogger(__name__)
pool = ConnectionPool(config.POSTGRES_URL, min_size=1, max_size=10, open=False, kwargs={"row_factory": dict_row},
                      check=ConnectionPool.check_connection)

TABLES = """
CREATE TABLE IF NOT EXISTS messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    position bigint GENERATED ALWAYS AS IDENTITY,
    thread_id text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    score smallint,
    comment text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages (thread_id, position);
"""

# Finds passages by meaning and by exact words, then combines both rankings.
# Exact words matter for names such as CrashLoopBackOff.
# The source is written into the query because each source has its own index.
SEARCH = """
WITH question AS (
    SELECT replace(plainto_tsquery('english', %(text)s)::text, '&', '|')::tsquery AS words
), meaning AS (
    SELECT id, row_number() OVER (ORDER BY distance) AS rank
    FROM (SELECT id, embedding <=> %(vector)s::halfvec AS distance FROM passages
          WHERE source = '{source}' ORDER BY distance LIMIT 20) AS nearest
), exact AS (
    SELECT id, row_number() OVER (ORDER BY score DESC) AS rank
    FROM (SELECT passages.id, ts_rank_cd(passages.words, question.words, 1) AS score FROM passages, question
          WHERE source = '{source}' AND passages.words @@ question.words ORDER BY score DESC LIMIT 20) AS best
)
SELECT source, title, heading, author, url, content
FROM passages
JOIN (SELECT id, sum(1.0 / (60 + rank)) AS score
      FROM (SELECT * FROM meaning UNION ALL SELECT * FROM exact) AS ranked GROUP BY id) AS scores USING (id)
ORDER BY score DESC LIMIT %(limit)s
"""
SOURCES = ("docs", "stackoverflow", "failure")


def prepare():
    with pool.connection() as connection:
        connection.execute("SELECT pg_advisory_xact_lock(7638)")  # Copies of the API can start together
        connection.execute(TABLES)


def is_ready() -> bool:
    try:
        with pool.connection(timeout=2) as connection:
            if not connection.execute("SELECT to_regclass('data_version') AS name").fetchone()["name"]:
                return False  # The data hasn't been loaded yet
            data = connection.execute("SELECT model FROM data_version").fetchone()
            return data is not None and data["model"] == MODEL
    except Exception:
        logger.warning("The database isn't ready", exc_info=True)
        return False


def search(text: str, limits: dict[str, int]) -> list[dict]:
    """Searches each source on its own, so that the docs always get a place."""
    values = {"text": text, "vector": json.dumps(embed_question(text))}
    with pool.connection() as connection:
        return [
            passage
            for source in SOURCES if limits.get(source)
            for passage in connection.execute(SEARCH.format(source=source), {**values, "limit": limits[source]})
        ]


def history(thread_id: str, limit: int = 6) -> list[dict]:
    with pool.connection() as connection:
        rows = connection.execute(
            "SELECT role, content FROM messages WHERE thread_id = %s ORDER BY position DESC LIMIT %s",
            (thread_id, limit),
        ).fetchall()
    return rows[::-1]


def save(thread_id: str, question: str, answer: str) -> str:
    add = "INSERT INTO messages (thread_id, role, content) VALUES (%s, %s, %s) RETURNING id"
    with pool.connection() as connection:
        connection.execute(add, (thread_id, "user", question))
        return str(connection.execute(add, (thread_id, "assistant", answer)).fetchone()["id"])


def rate(answer_id: str, score: int | None, comment: str) -> bool:
    with pool.connection() as connection:
        return connection.execute(
            "UPDATE messages SET score = coalesce(%s, score), comment = coalesce(nullif(%s, ''), comment) "
            "WHERE id = %s AND role = 'assistant'",
            (score, comment, answer_id),
        ).rowcount == 1
