from types import SimpleNamespace

import httpx
import pytest
from openai import RateLimitError

from kubelore import llm


def limit(wait):
    headers = {"retry-after": wait} if wait else {}
    response = httpx.Response(429, headers=headers, request=httpx.Request("POST", "https://x"))
    return RateLimitError("limit", response=response, body=None)


def service(*replies):
    """A stand-in for an AI service, which gives these replies in order."""
    replies = iter(replies)

    def create(**_):
        reply = next(replies)
        if isinstance(reply, Exception):
            raise reply
        return SimpleNamespace(choices=[SimpleNamespace(finish_reason="stop", message=SimpleNamespace(content=reply))])
    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    client.with_options = lambda **_: client
    return client


@pytest.mark.parametrize(("wait", "answer", "waited"), [("5", "first", [6]), ("3600", "second", []), (None, "second", [])])
def test_short_waits_are_better_than_another_model(monkeypatch, wait, answer, waited):
    slept = []
    monkeypatch.setattr(llm.time, "sleep", slept.append)
    monkeypatch.setattr(llm, "groq", service(limit(wait), "first"))
    monkeypatch.setattr(llm, "google", service("second"))
    assert llm.ask(["groq/one", "two", "three"], []) == answer
    assert slept == waited


def test_every_model_is_tried_in_order(monkeypatch):
    monkeypatch.setattr(llm, "google", service(limit(None), limit(None)))
    monkeypatch.setattr(llm, "groq", service(limit(None)))
    with pytest.raises(llm.NoAnswer):
        llm.ask(["one", "groq/two", "three"], [])
