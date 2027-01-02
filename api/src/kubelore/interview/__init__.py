"""Interview questions with checked answers. Each file is a subject, such as linux.yaml, and holds questions by topic."""

import random
import re
from pathlib import Path

import yaml

SUBJECTS: dict[str, dict[str, list[dict]]] = {
    file.stem: yaml.safe_load(file.read_text()) for file in sorted(Path(__file__).parent.glob("*.yaml"))
}
# Written in front of a question in what the AI remembers of a chat, so that we know what someone is answering
ASKED = "[Interview question]"
FOLLOW_UP = "[Interview follow-up]"


def topics() -> str:
    """Every topic, as the planner should write it."""
    return ", ".join(f"{subject} {topic}" for subject, found in SUBJECTS.items() for topic in found)


def words(text: str) -> set[str]:
    """Without the s at the end, so that "disk" is also "disks"."""
    return {word.rstrip("s") for word in re.findall(r"[a-z0-9]{2,}", text.lower())}


def questions(about: str) -> list[dict]:
    """The questions about "linux disks", everything in "linux", or everything for "devops". Empty for an unknown subject."""
    wanted = words(about)
    named = {subject: found for subject, found in SUBJECTS.items() if words(subject) & wanted}
    topics_found = [found for topics in (named or SUBJECTS).values() for topic, found in topics.items() if words(topic) & wanted]
    if not topics_found and (named or "devop" in wanted):
        topics_found = [found for topics in (named or SUBJECTS).values() for found in topics.values()]
    return [question for found in topics_found for question in found]


def closest(text: str, limit: int = 4) -> list[dict]:
    """The questions that share the most words with the text. Rare words count more."""
    everything = [q for found in SUBJECTS.values() for topic in found.values() for q in topic]
    known = [words(q["question"]) for q in everything]
    scores = [sum(1 / sum(word in other for other in known) for word in words(text) & mine) for mine in known]
    best = sorted(range(len(known)), key=lambda i: -scores[i])[:limit]
    return [everything[i] for i in best if scores[i]]


def said(messages: list[dict]) -> str:
    return "\n".join(m["content"] for m in messages if m["role"] == "assistant")


def pick(about: str, messages: list[dict]) -> dict | None:
    """A question that wasn't asked in this chat yet."""
    before = said(messages)
    left = [q for q in questions(about) if q["question"] not in before]
    return random.choice(left) if left else None


def last_asked(messages: list[dict]) -> tuple[str, dict] | None:
    """The subject and the question from the list that was asked last, if the chat is in an interview."""
    before = said(messages)
    asked = [(before.rfind(f"{ASKED} {q['question']}"), subject, q)
             for subject, found in SUBJECTS.items() for topic in found.values() for q in topic]
    position, subject, question = max(asked, key=lambda found: found[0])
    return (subject, question) if position >= 0 else None
