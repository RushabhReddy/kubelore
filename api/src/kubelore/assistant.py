"""Answers one question: plan, search, answer, check the YAML."""

import logging
import random
import re
from datetime import date
from typing import Literal

from pydantic import BaseModel

from kubelore import db, interview, prompts
from kubelore.config import config
from kubelore.llm import NoAnswer, ask
from kubelore.secrets import hide_secrets
from kubelore.validate import check, pasted_yaml, yaml_blocks

logger = logging.getLogger(__name__)
VERSION = config.KUBERNETES_VERSION.rsplit(".", 1)[0]


# How much to read from each source. Groq's free plan limits how long a request can be.
PASSAGES = {
    "concept": {"docs": 4, "stackoverflow": 2},
    "yaml": {"docs": 3, "stackoverflow": 2},
    "problem": {"docs": 3, "stackoverflow": 2, "failure": 2},
    "quiz": {"docs": 5, "failure": 3},
}


class Plan(BaseModel):
    kind: Literal["chat", "career", "concept", "problem", "yaml", "quiz", "interview", "interview_reply", "interview_answer"]
    search: str


class QuizQuestion(BaseModel):
    question: str
    options: list[str]
    answer: int
    explanation: str
    source: int


class Quiz(BaseModel):
    questions: list[QuizQuestion]


class Solved(BaseModel):
    right: list[int]


class QuizCheck(BaseModel):
    questions: list[Solved]


class Feedback(BaseModel):
    gave_up: bool
    feedback: str
    strong_answer: str
    follow_up: str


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
    # Some models write 【1】, [source 1] or [1, 2] instead of [1]
    for i in range(0, len(parts), 2):
        text = re.sub(r"【(\d{1,2})[^】]*】", r"[\1]", parts[i])
        text = re.sub(r"\[sources?\s+(?=\d)", "[", text, flags=re.IGNORECASE)
        text = re.sub(r"\[(\d{1,2}(?:\s*,\s*\d{1,2})+)\]", lambda m: "".join(f"[{n.strip()}]" for n in m[1].split(",")), text)
        parts[i] = re.sub(r"\[(\d{1,2})\](?!\()", link, text)
    return "".join(parts), [describe(doc) for doc in used]


def describe(passage: dict) -> dict:
    """What people see of a source: everything except its text."""
    return {key: passage[key] for key in ("source", "title", "heading", "author", "url")}


def numbered(passages: list[dict]) -> str:
    names = {"docs": "Official docs", "stackoverflow": "Stack Overflow", "failure": "Example of a failing Pod"}
    return "\n\n".join(
        f"[{i}] {names[p['source']]}: {' - '.join(filter(None, (p['title'], p['heading'])))}\n{p['content']}"
        for i, p in enumerate(passages, 1))


def shuffled(q: QuizQuestion) -> dict:
    """Models nearly always put the right option first."""
    options = random.sample(q.options, len(q.options))
    return {"question": q.question, "options": options, "answer": options.index(q.options[q.answer])}


def make_quiz(messages: list[dict], docs: list[dict]):
    """Models often write questions with two right answers, so each question is answered again without the solution."""
    prompt = prompts.QUIZ.format(version=VERSION, sources=numbered(docs))
    quiz = ask(config.ANSWER_MODELS, [{"role": "system", "content": prompt}, *messages], result=Quiz, max_tokens=6000)
    questions = [q for q in quiz.questions if len(q.options) == 4 and len(set(q.options)) == 4
                 and 0 <= q.answer < 4 and 1 <= q.source <= len(docs)]
    yield {"type": "step", "text": "Checking every question"}
    shown = "\n\n".join("\n".join([f"Question {i}: {q.question}", *(f"{n}: {option}" for n, option in enumerate(q.options))])
                        for i, q in enumerate(questions, 1))
    checked = ask(config.CHECK_MODELS, [{"role": "system", "content": prompts.QUIZ_CHECK.format(version=VERSION)},
                                        {"role": "user", "content": shown}], result=QuizCheck, effort="medium")
    good = [q for q, found in zip(questions, checked.questions, strict=False) if found.right == [q.answer]]
    logger.info("%s of %s quiz questions were good", len(good), len(quiz.questions))
    if not good:
        raise NoAnswer
    return [{**shuffled(q), "explanation": q.explanation, "source": describe(docs[q.source - 1])} for q in good[:5]]


def practise(plan: Plan, messages: list[dict]) -> tuple[str, str]:
    """One step of a job interview. Returns what people see, and the question at its end for the AI to remember."""
    asked = interview.last_asked(messages)
    if plan.kind == "interview_reply" and asked:
        subject, question = asked
        last = [m["content"] for m in messages if m["role"] == "assistant"][-1]
        is_follow_up = interview.FOLLOW_UP in last
        current = last.split(interview.FOLLOW_UP)[-1].strip() if is_follow_up else question["question"]
        reference = f"A checked answer to compare with{' (to the question before this one)' if is_follow_up else ''}:\n{question['answer']}"
        said = ask(config.ANSWER_MODELS, [
            {"role": "system", "content": prompts.INTERVIEWER.format(question=current, reference=reference)},
            {"role": "user", "content": messages[-1]["content"]}], result=Feedback, effort="medium")
        quote = "\n".join(f"> {line}".rstrip() for line in said.strong_answer.strip().lstrip(">").strip().split("\n"))
        reply = f"{'No problem.' if said.gave_up else said.feedback.strip()}\n\n**How you could say it:**\n\n{quote}\n\n---\n\n"
        # No follow-up on something they don't know yet
        if not is_follow_up and not said.gave_up:
            return f"{reply}**Follow-up:** {said.follow_up}", f"{interview.FOLLOW_UP} {said.follow_up}"
        before, about = reply, plan.search if interview.questions(plan.search) else subject
    else:
        before, about = "", plan.search or (asked[0] if asked else "")

    if not interview.questions(about):
        ready = ", ".join({"aws": "AWS"}.get(name, name.capitalize()) for name in interview.SUBJECTS)
        return f"I can only practise interviews about **{ready}** so far. Which one shall we start with?", ""
    new = interview.pick(about, messages)
    if not new:
        return f"{before}That was the last question I have about this. Well done! Name another topic to go on.", ""
    hint = "" if asked else ("\n\nAnswer in your own words, as if you're saying it out loud. Then I'll tell you what was good and what was missing. "
                             "Not sure? Just say so.")
    return f"{before}**{new['question']}**{hint}", f"{interview.ASKED} {new['question']}"


def today() -> str:
    return f"{date.today():%d %B %Y}"


def problems_in(checks: list[dict]) -> list[str]:
    return [problem for result in checks for problem in result["problems"]]


def respond(question: str, thread_id: str, owner: str):
    """Yields progress steps, then the final answer."""
    # Before anything else, so that secrets are neither saved nor sent to an AI service
    question, hidden = hide_secrets(question)
    if hidden:
        yield {"type": "hidden", "count": hidden, "question": question}
    earlier = [{"role": m["role"], "content": m["content"][:3000]} for m in db.history(thread_id)]
    messages = [*earlier, {"role": "user", "content": question}]
    db.start(thread_id, question, owner)
    yield {"type": "step", "text": "Reading your question"}

    plan = ask(config.QUICK_MODELS, [{"role": "system", "content": prompts.PLAN.format(topics=interview.topics())}, *messages], result=Plan, max_tokens=1000)
    if plan.kind in ("interview", "interview_reply"):
        if plan.kind == "interview_reply":
            yield {"type": "step", "text": "Thinking about your answer"}
        # The whole chat, so that no question comes twice
        text, asked = practise(plan, [*db.history(thread_id, limit=500)[:-1], messages[-1]])
        yield final(thread_id, f"{text}\n{asked}", text)
        return

    if plan.kind == "interview_answer":
        known = "\n\n".join(f"Question: {q['question']}\nAnswer: {q['answer']}" for q in interview.closest(f"{plan.search} {question}"))
        reference = known and f"Checked answers, newer than what you learned. If one fits the question, stay close to it and use its facts. They also show the right tone.\n\n{known}"
        reply = ask(config.ANSWER_MODELS, [{"role": "system", "content": prompts.INTERVIEW_ANSWER.format(reference=reference)}, *messages],
                    effort="medium")
        yield final(thread_id, reply, reply)
        return

    if plan.kind in ("chat", "career"):
        # Nothing to search for. Small talk doesn't need the larger models, which have daily limits.
        models, prompt = {"chat": (config.QUICK_MODELS, prompts.CHAT), "career": (config.ANSWER_MODELS, prompts.CAREER)}[plan.kind]
        reply = ask(models, [{"role": "system", "content": prompt.format(version=VERSION, today=today())}, *messages])
        yield final(thread_id, reply, reply)
        return

    limits = PASSAGES[plan.kind]
    names = {"docs": "the Kubernetes docs", "stackoverflow": "Stack Overflow", "failure": "failing Pods"}
    docs = []
    if plan.search or plan.kind == "quiz":
        yield {"type": "step", "text": "Searching " + ", ".join(names[source] for source in limits)}
        docs = db.search(plan.search or question[:500], limits)

    if plan.kind == "quiz":
        yield {"type": "step", "text": "Writing your quiz"}
        questions = yield from make_quiz(messages, docs)
        text = f"Here's a quiz with {len(questions)} question{'s' if len(questions) > 1 else ''}. Pick an answer to see if it's right."
        asked = "\n".join(f"- {q['question']} (Answer: {q['options'][q['answer']]})" for q in questions)
        yield final(thread_id, f"{text}\n{asked}", text, quiz=questions)
        return

    pasted = pasted_yaml(question)
    if pasted:
        yield {"type": "step", "text": "Checking your YAML"}
        found = check(pasted)
        if found["status"] != "unchecked":
            note = "\n".join(found["problems"]) or "No mistakes in its structure. The problem may be in its values."
            messages[-1] = {"role": "user", "content": f"{question}\n\n[Validator result for this YAML]\n{note}"}

    yield {"type": "step", "text": "Writing the answer"}
    messages[-1] = {"role": "user", "content": messages[-1]["content"]
                    + prompts.REMINDER.format(kind=prompts.REMINDERS[plan.kind])}
    sources = numbered(docs) or "Nothing was found that fits. Use what you know, without numbers."
    messages.insert(0, {"role": "system", "content": prompts.ANSWER.format(version=VERSION, today=today(), sources=sources)})
    answer = ask(config.ANSWER_MODELS, messages, effort="medium")

    if yaml_blocks(answer):
        yield {"type": "step", "text": "Checking the YAML"}
    checks = [check(block) for block in yaml_blocks(answer)]
    if problems_in(checks):
        yield {"type": "step", "text": "Fixing a mistake I found"}
        request = prompts.REPAIR.format(version=VERSION, problems="\n".join(problems_in(checks)))
        try:
            second = ask(config.ANSWER_MODELS, [
                *messages, {"role": "assistant", "content": answer}, {"role": "user", "content": request}])
            rechecked = [check(block) for block in yaml_blocks(second)]
            if rechecked and len(problems_in(rechecked)) < len(problems_in(checks)):
                answer, checks = second, rechecked
        except NoAnswer:
            logger.warning("Couldn't repair the YAML; showing it with its problems")

    text, sources = link_sources(answer, docs)
    # What was found but not numbered in the answer, so it isn't shown as proof of what the answer says
    related = [source for source in map(describe, docs) if source not in sources]
    yield final(thread_id, answer, text, sources, checks, related=related)


def final(thread_id, for_ai, answer, sources=(), checks=(), quiz=(), related=()):
    """Saves the answer twice: as the AI should remember it, and as people see it."""
    result = {"answer": answer, "sources": list(sources), "checks": list(checks), "quiz": list(quiz),
              "related": list(related)}
    return {"type": "final", "id": db.save(thread_id, for_ai, result), "score": None, **result}
