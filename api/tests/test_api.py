from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from kubelore import app as api

# Not used as a context manager, so the startup code that needs a database doesn't run
client = TestClient(api.app, headers={"X-Owner": "local"})


def test_health_works_without_a_database():
    assert client.get("/health").status_code == 200


@pytest.mark.parametrize(("ready", "code"), [(True, 200), (False, 503)])
def test_ready(monkeypatch, ready, code):
    monkeypatch.setattr(api.db, "is_ready", lambda: ready)
    assert client.get("/ready").status_code == code


@pytest.mark.parametrize("body", [
    {"question": "", "thread_id": "t"}, {"question": "a" * 8001, "thread_id": "t"},
    {"question": "hi", "thread_id": "t" * 65}, {"question": "hi"},
])
def test_bad_questions_are_rejected(body):
    assert client.post("/chat", json=body).status_code == 422


def test_errors_are_reported_without_details(monkeypatch, caplog):
    def fail(*_):
        raise RuntimeError("secret text")
        yield
    monkeypatch.setattr(api, "respond", fail)
    response = client.post("/chat", json={"question": "hi", "thread_id": "t"})
    assert response.text == 'data: {"type": "error"}\n\n'
    assert "secret text" not in caplog.text


@pytest.mark.parametrize(("found", "code"), [(True, 204), (False, 404)])
def test_feedback(monkeypatch, found, code):
    monkeypatch.setattr(api.db, "rate", lambda *_: found)
    assert client.post("/feedback", json={"answer_id": str(uuid4()), "score": 1}).status_code == code
    assert client.post("/feedback", json={"answer_id": "x", "score": 1}).status_code == 422


def test_chats(monkeypatch):
    monkeypatch.setattr(api.db, "turns", lambda chat, owner: [] if chat == "mine" else None)
    monkeypatch.setattr(api.db, "delete_chat", lambda chat, owner: chat == "mine")
    assert client.get("/chats/mine").status_code == 200
    assert client.get("/chats/other").status_code == 404
    assert client.delete("/chats/mine").status_code == 204
    assert client.delete("/chats/other").status_code == 404


def test_practice_shows_the_solution_only_when_asked(monkeypatch):
    monkeypatch.setattr(api.db, "last_attempt", lambda *_: None)
    assert "solution" not in client.get("/practice/role").json()
    assert "kind: Role" in client.get("/practice/role/solution").json()["solution"]
    assert client.get("/practice/unknown").status_code == 404
    assert client.post("/practice/role", json={"answer": "a" * 6001}).status_code == 422


def test_odd_answers_still_get_a_reply(monkeypatch):
    saved = []
    monkeypatch.setattr(api.db, "save_attempt", lambda *attempt: saved.append(attempt))
    monkeypatch.setattr(api.db, "progress", lambda _: {})
    for answer in ("[" * 5900, "a\0b"):
        assert client.post("/practice/role", json={"answer": answer}).json()["passed"] is False
    assert saved[1][1] == "ab"  # Postgres can't store the character in between


def test_secrets_in_feedback_are_hidden(monkeypatch):
    saved = []
    monkeypatch.setattr(api.db, "rate", lambda *values: saved.append(values) or True)
    client.post("/feedback", json={"answer_id": str(uuid4()), "comment": "it ignored password=hunter2"})
    assert saved[0][2] == "it ignored password=HIDDEN"


def test_half_an_emoji_is_refused():
    response = client.post("/practice/role", content=b'{"answer": "\\ud83d"}', headers={"Content-Type": "application/json"})
    assert response.status_code == 422


@pytest.mark.parametrize("owner", [None, "", "github:", "github:1 OR 1", "someone"])
def test_requests_need_an_owner(owner):
    visitor = TestClient(api.app, headers={"X-Owner": owner} if owner is not None else {})
    for path in ("/chats", "/chats/mine", "/practice", "/practice/role"):
        assert visitor.get(path).status_code == 422
    assert visitor.post("/chat", json={"question": "hi", "thread_id": "t"}).status_code == 422
    assert visitor.post("/feedback", json={"answer_id": str(uuid4()), "score": 1}).status_code == 422


def test_everyone_gets_their_own(monkeypatch):
    monkeypatch.setattr(api.db, "chats", lambda owner, words: [owner])
    for owner in ("github:1", "github:2"):
        assert client.get("/chats", headers={"X-Owner": owner}).json() == [owner]


def test_every_route_asks_whose_it_is():
    open_to_all = {"/health", "/ready"}
    for path, methods in api.app.openapi()["paths"].items():
        for method in methods.values():
            needs_owner = any(p["name"] == "X-Owner" and p["required"] for p in method.get("parameters", []))
            assert needs_owner or path in open_to_all, path


def test_an_account_is_deleted_only_for_its_owner(monkeypatch):
    deleted = []
    monkeypatch.setattr(api.db, "delete_everything", deleted.append)
    assert client.delete("/account", headers={"X-Owner": "github:1"}).status_code == 204
    assert deleted == ["github:1"]
