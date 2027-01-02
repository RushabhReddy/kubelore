import json
import logging

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from kubelore.config import config
from kubelore.embeddings import MODEL, embed_question

logger = logging.getLogger(__name__)
pool = ConnectionPool(config.POSTGRES_URL, min_size=1, max_size=10, open=False, kwargs={"row_factory": dict_row},
                      check=ConnectionPool.check_connection)

TABLES = """
CREATE TABLE IF NOT EXISTS chats (
    id text PRIMARY KEY,
    owner text NOT NULL,
    title text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chats_owner ON chats (owner, updated_at DESC);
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
-- What the website needs to show an answer again: sources, checks and quiz
ALTER TABLE messages ADD COLUMN IF NOT EXISTS result jsonb;
-- Chats from before there was a list of chats
INSERT INTO chats (id, owner, title, updated_at)
SELECT DISTINCT ON (thread_id) thread_id, 'local', left(split_part(content, E'\\n', 1), 80), created_at
FROM messages WHERE role = 'user' AND NOT EXISTS (SELECT FROM chats WHERE id = thread_id)
ORDER BY thread_id, position;
CREATE TABLE IF NOT EXISTS attempts (
    id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    owner text NOT NULL,
    task_id text NOT NULL,
    answer text NOT NULL,
    passed boolean NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_task ON attempts (owner, task_id, id);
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


def start(thread_id: str, question: str, owner: str):
    """Saves the question before it's answered, so it isn't lost if the answer fails."""
    title = question.strip().split("\n", 1)[0][:80]
    with pool.connection() as connection:
        mine = connection.execute(
            "INSERT INTO chats (id, owner, title) VALUES (%s, %s, %s) "
            "ON CONFLICT (id) DO UPDATE SET updated_at = now() WHERE chats.owner = excluded.owner",
            (thread_id, owner, title)).rowcount
        if not mine:
            raise PermissionError("This chat belongs to someone else")
        # Trying again shouldn't leave the same question there twice
        connection.execute(
            "DELETE FROM messages WHERE id = (SELECT id FROM messages WHERE thread_id = %s "
            "ORDER BY position DESC LIMIT 1) AND role = 'user' AND content = %s", (thread_id, question))
        connection.execute("INSERT INTO messages (thread_id, role, content) VALUES (%s, 'user', %s)",
                           (thread_id, question))


def save(thread_id: str, answer: str, result: dict) -> str:
    with pool.connection() as connection:
        row = connection.execute(
            # Nothing is saved if the chat was deleted in the meantime
            "INSERT INTO messages (thread_id, role, content, result) SELECT id, 'assistant', %s, %s FROM chats "
            "WHERE id = %s RETURNING id", (answer, Jsonb(result), thread_id)).fetchone()
        return str(row["id"]) if row else ""


def chats(owner: str, words: str = "") -> list[dict]:
    with pool.connection() as connection:
        return connection.execute(
            "SELECT id, title FROM chats WHERE owner = %(owner)s AND (%(words)s = '' "
            "OR strpos(lower(title), lower(%(words)s)) > 0 OR EXISTS (SELECT FROM messages WHERE thread_id = chats.id "
            "AND strpos(lower(content), lower(%(words)s)) > 0)) ORDER BY updated_at DESC LIMIT 200",
            {"owner": owner, "words": words}).fetchall()


def turns(chat_id: str, owner: str) -> list[dict] | None:
    """Every question with its answer, or None if there's no such chat."""
    with pool.connection() as connection:
        if not connection.execute("SELECT FROM chats WHERE id = %s AND owner = %s", (chat_id, owner)).rowcount:
            return None
        rows = connection.execute("SELECT id, role, content, result, score FROM messages WHERE thread_id = %s "
                                  "ORDER BY position", (chat_id,)).fetchall()
    found = []
    for row in rows:
        if row["role"] == "user":
            found.append({"question": row["content"], "result": None})
        elif found:
            empty = {"answer": row["content"], "sources": [], "related": [], "checks": [], "quiz": []}
            found[-1]["result"] = {**empty, **(row["result"] or {}), "id": str(row["id"]), "score": row["score"]}
    return found


def delete_chat(chat_id: str, owner: str) -> bool:
    with pool.connection() as connection:
        found = connection.execute("DELETE FROM chats WHERE id = %s AND owner = %s", (chat_id, owner)).rowcount == 1
        if found:
            connection.execute("DELETE FROM messages WHERE thread_id = %s", (chat_id,))
        return found


def delete_everything(owner: str):
    with pool.connection() as connection:
        connection.execute("DELETE FROM messages WHERE thread_id IN (SELECT id FROM chats WHERE owner = %s)", (owner,))
        connection.execute("DELETE FROM chats WHERE owner = %s", (owner,))
        connection.execute("DELETE FROM attempts WHERE owner = %s", (owner,))


def progress(owner: str) -> dict[str, bool]:
    with pool.connection() as connection:
        rows = connection.execute("SELECT task_id, bool_or(passed) AS solved FROM attempts WHERE owner = %s "
                                  "GROUP BY task_id", (owner,)).fetchall()
    return {row["task_id"]: row["solved"] for row in rows}


def last_attempt(task_id: str, owner: str) -> str | None:
    with pool.connection() as connection:
        row = connection.execute("SELECT answer FROM attempts WHERE owner = %s AND task_id = %s "
                                 "ORDER BY id DESC LIMIT 1", (owner, task_id)).fetchone()
    return row["answer"] if row else None


def save_attempt(task_id: str, answer: str, passed: bool, owner: str):
    with pool.connection() as connection:
        connection.execute("INSERT INTO attempts (owner, task_id, answer, passed) VALUES (%s, %s, %s, %s)",
                           (owner, task_id, answer, passed))


def rate(answer_id: str, score: int | None, comment: str, owner: str) -> bool:
    with pool.connection() as connection:
        return connection.execute(
            "UPDATE messages SET score = coalesce(%s, score), comment = coalesce(nullif(%s, ''), comment) "
            "WHERE id = %s AND role = 'assistant' AND thread_id IN (SELECT id FROM chats WHERE owner = %s)",
            (score, comment, answer_id, owner),
        ).rowcount == 1
