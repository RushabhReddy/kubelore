import os

import pytest

# Set before the app is imported, so tests never use real keys or a real database.
os.environ.update({"GROQ_API_KEY": "test", "GOOGLE_API_KEY": "test", "POSTGRES_URL": "postgresql://test"})

from kubelore import assistant

DOCS = [{"source": "docs", "title": f"Page {i}", "heading": "", "author": "", "url": f"https://x/{i}", "content": "text"}
        for i in (1, 2, 3)]


@pytest.fixture
def run(monkeypatch):
    """Runs a question with a stand-in database, and the AI's replies given in order."""
    def start(replies, checks=(), question="question", earlier=()):
        replies, checks, seen = iter(replies), iter(checks), {"prompts": []}

        def ask(model, messages, **options):
            seen["prompts"].append(messages)
            reply = next(replies)
            if isinstance(reply, Exception):
                raise reply
            return reply

        monkeypatch.setattr(assistant, "ask", ask)
        monkeypatch.setattr(assistant, "check", lambda text: next(checks))
        monkeypatch.setattr(assistant.db, "history", lambda thread, limit=6: list(earlier))
        monkeypatch.setattr(assistant.db, "search", lambda text, limits: seen.update(limits=limits) or DOCS)
        monkeypatch.setattr(assistant.db, "start", lambda thread, question, owner: seen.update(started=question))
        monkeypatch.setattr(assistant.db, "save", lambda thread, answer, result: seen.update(saved=result) or "id")
        return list(assistant.respond(question, "thread", "me"))[-1], seen
    return start
