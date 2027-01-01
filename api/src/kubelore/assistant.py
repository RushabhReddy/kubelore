"""Answers one question: plan, search the docs, answer, check the YAML."""

import logging
import re
from typing import Literal

from pydantic import BaseModel

from kubelore import db, prompts
from kubelore.config import config
from kubelore.llm import NoAnswer, ask
from kubelore.validate import check, pasted_yaml, yaml_blocks

logger = logging.getLogger(__name__)
VERSION = config.KUBERNETES_VERSION.rsplit(".", 1)[0]


# How much to read from each source. Groq's free plan limits how long a request can be.
PASSAGES = {
    "concept": {"docs": 5},
    "yaml": {"docs": 4, "stackoverflow": 1},
    "problem": {"docs": 3, "stackoverflow": 2, "failure": 1},
    "quiz": {"docs": 6},
}


class Plan(BaseModel):
    kind: Literal["concept", "problem", "yaml", "quiz", "other"]
    reply: str
    search: str


class QuizQuestion(BaseModel):
    question: str
    options: list[str]
    answer: int
    explanation: str
    source: int


class Quiz(BaseModel):
    questions: list[QuizQuestion]


def link_sources(answer: str, docs: list[dict]) -> tuple[str, list[dict]]:
    """Turns [1] into a link, outside code, and returns the docs that were used."""
    used = []

    def link(match):
        number = int(match[1])
        if not 1 <= number <= len(docs):
            return ""
        doc = docs[number - 1]
        if doc not in used:
            used.append(doc)
        return f"[\\[{used.index(doc) + 1}\\]]({doc['url']})"

    parts = re.split(r"(```.*?```|`[^`\n]*`)", answer, flags=re.DOTALL)
    parts[::2] = [re.sub(r"\[(\d{1,2})\](?!\()", link, part) for part in parts[::2]]
    return "".join(parts), [describe(doc) for doc in used]


def describe(passage: dict) -> dict:
    """What people see of a source: everything except its text."""
    return {key: passage[key] for key in ("source", "title", "heading", "author", "url")}


def numbered(passages: list[dict]) -> str:
    names = {"docs": "Official docs", "stackoverflow": "Stack Overflow", "failure": "Example of a failing Pod"}
    return "\n\n".join(
        f"[{i}] {names[p['source']]}: {' - '.join(filter(None, (p['title'], p['heading'])))}\n{p['content']}"
        for i, p in enumerate(passages, 1))


def make_quiz(messages: list[dict], docs: list[dict]) -> list[dict]:
    """Models sometimes write a broken question, so those are left out."""
    prompt = prompts.QUIZ.format(version=VERSION, sources=numbered(docs))
    quiz = ask(config.ANSWER_MODEL, [{"role": "system", "content": prompt}, *messages], result=Quiz)
    questions = [
        {**q.model_dump(exclude={"source"}), "source": describe(docs[q.source - 1])}
        for q in quiz.questions
        if len(q.options) == 4 and len(set(q.options)) == 4 and 0 <= q.answer < 4 and 1 <= q.source <= len(docs)
    ]
    if not questions:
        raise NoAnswer
    return questions


def problems_in(checks: list[dict]) -> list[str]:
    return [problem for result in checks for problem in result["problems"]]


def respond(question: str, thread_id: str):
    """Yields progress steps, then the final answer."""
    yield {"type": "step", "text": "Reading your question"}
    earlier = [{"role": m["role"], "content": m["content"][:3000]} for m in db.history(thread_id)]
    messages = [*earlier, {"role": "user", "content": question}]

    plan = ask(config.PLAN_MODEL, [{"role": "system", "content": prompts.PLAN}, *messages], result=Plan, max_tokens=1000)
    if plan.kind == "other":
        reply = plan.reply or "I can help with Kubernetes: ideas, problems and YAML files. What are you working on?"
        yield final(db.save(thread_id, question, reply), reply)
        return

    limits = PASSAGES[plan.kind]
    yield {"type": "step", "text": "Searching the docs and real problems" if "stackoverflow" in limits
           else "Searching the Kubernetes docs"}
    docs = db.search(plan.search or question[:500], limits)

    if plan.kind == "quiz":
        yield {"type": "step", "text": "Writing your quiz"}
        questions = make_quiz(messages, docs)
        text = f"Here's a quiz with {len(questions)} questions. Pick an answer to see if it's right."
        asked = "\n".join(f"- {q['question']} (Answer: {q['options'][q['answer']]})" for q in questions)
        yield final(db.save(thread_id, question, f"{text}\n{asked}"), text, quiz=questions)
        return

    pasted = pasted_yaml(question)
    if pasted:
        yield {"type": "step", "text": "Checking your YAML"}
        found = check(pasted)
        if found["status"] != "unchecked":
            note = "\n".join(found["problems"]) or "No mistakes in its structure. The problem may be in its values."
            messages[-1] = {"role": "user", "content": f"{question}\n\n[Validator result for this YAML]\n{note}"}

    yield {"type": "step", "text": "Writing the answer"}
    messages.insert(0, {"role": "system", "content": prompts.ANSWER.format(version=VERSION, sources=numbered(docs))})
    answer = ask(config.ANSWER_MODEL, messages)

    if yaml_blocks(answer):
        yield {"type": "step", "text": "Checking the YAML"}
    checks = [check(block) for block in yaml_blocks(answer)]
    if problems_in(checks):
        yield {"type": "step", "text": "Fixing a mistake I found"}
        request = prompts.REPAIR.format(version=VERSION, problems="\n".join(problems_in(checks)))
        try:
            second = ask(config.ANSWER_MODEL, [
                *messages, {"role": "assistant", "content": answer}, {"role": "user", "content": request}])
            rechecked = [check(block) for block in yaml_blocks(second)]
            if rechecked and len(problems_in(rechecked)) < len(problems_in(checks)):
                answer, checks = second, rechecked
        except NoAnswer:
            logger.warning("Couldn't repair the YAML; showing it with its problems")

    text, sources = link_sources(answer, docs)
    yield final(db.save(thread_id, question, answer), text, sources, checks)


def final(answer_id, answer, sources=(), checks=(), quiz=()):
    return {"type": "final", "id": answer_id, "answer": answer, "sources": list(sources), "checks": list(checks),
            "quiz": list(quiz)}
