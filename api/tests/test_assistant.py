import pytest

from kubelore import assistant
from kubelore.assistant import Plan, Quiz, QuizCheck, QuizQuestion, link_sources
from kubelore.llm import NoAnswer

DOCS = [{"source": "docs", "title": f"Page {i}", "heading": "", "author": "", "url": f"https://x/{i}", "content": "text"}
        for i in (1, 2, 3)]
VALID = {"status": "valid", "problems": []}
INVALID = {"status": "invalid", "problems": ["replicas: wrong type"]}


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
        monkeypatch.setattr(assistant.db, "history", lambda thread: list(earlier))
        monkeypatch.setattr(assistant.db, "search", lambda text, limits: seen.update(limits=limits) or DOCS)
        monkeypatch.setattr(assistant.db, "start", lambda thread, question, owner: seen.update(started=question))
        monkeypatch.setattr(assistant.db, "save", lambda thread, answer, result: seen.update(saved=result) or "id")
        return list(assistant.respond(question, "thread", "me"))[-1], seen
    return start


def test_source_numbers_become_links_outside_code():
    text, sources = link_sources("Use this [3]. And [1][3], not [9].\n```yaml\nargs: [1]\n```\n`a[2]`", DOCS)
    assert text == ("Use this [\\[1\\]](https://x/3). And [\\[2\\]](https://x/1)[\\[1\\]](https://x/3), not .\n"
                    "```yaml\nargs: [1]\n```\n`a[2]`")
    assert [s["url"] for s in sources] == ["https://x/3", "https://x/1"]


def test_other_number_styles_are_understood():
    text, sources = link_sources("One 【2†L1-L5】 and two [source 1, 3].", DOCS)
    assert [s["url"] for s in sources] == ["https://x/2", "https://x/1", "https://x/3"]
    assert "】" not in text


def test_pages_are_only_called_sources_if_the_answer_uses_them(run):
    last, _ = run([Plan(kind="concept", search="x"), "No numbers here."])
    assert last["sources"] == []
    assert len(last["related"]) == 3


@pytest.mark.parametrize("kind", ["chat", "career"])
def test_small_talk_and_exam_questions_are_answered_without_a_search(run, kind):
    last, seen = run([Plan(kind=kind, search=""), "Hi!"])
    assert last["answer"] == seen["saved"]["answer"] == "Hi!"
    assert "limits" not in seen


def test_small_talk_sees_the_conversation(run):
    earlier = [{"role": "user", "content": "My cat is called Pod"}, {"role": "assistant", "content": "Nice!"}]
    _, seen = run([Plan(kind="chat", search=""), "Pod."], earlier=earlier)
    assert "My cat is called Pod" in str(seen["prompts"][1])


def test_an_answer_works_without_sources(run):
    last, seen = run([Plan(kind="concept", search=""), "A text format."])
    assert last["answer"] == "A text format."
    assert last["sources"] == last["related"] == []
    assert "limits" not in seen


def test_problems_are_looked_up_in_every_source(run):
    last, seen = run([Plan(kind="problem", search="crash"), "Because of memory [1]."])
    assert set(seen["limits"]) == {"docs", "stackoverflow", "failure"}
    assert last["sources"][0]["url"] == "https://x/1"


def test_secrets_are_neither_saved_nor_sent(run):
    _, seen = run([Plan(kind="problem", search="x"), "Fix it."], question="Login fails with DB_PASSWORD=hunter2")
    assert "hunter2" not in str(seen)
    assert seen["started"] == "Login fails with DB_PASSWORD=HIDDEN"


def test_invalid_yaml_is_corrected(run):
    last, _ = run([Plan(kind="yaml", search="x"), "```yaml\nbad\n```", "```yaml\ngood\n```"], [INVALID, VALID])
    assert "good" in last["answer"]
    assert last["checks"] == [VALID]


@pytest.mark.parametrize("second", ["No file this time", NoAnswer()])
def test_a_failed_correction_shows_the_first_answer_with_its_problem(run, second):
    last, _ = run([Plan(kind="yaml", search="x"), "```yaml\nbad\n```", second], [INVALID])
    assert "bad" in last["answer"]
    assert last["checks"] == [INVALID]


def test_pasted_yaml_is_checked_before_answering(run):
    question = "Why doesn't this work?\napiVersion: v1\nkind: Pod"
    _, seen = run([Plan(kind="problem", search="x"), "Fix it."], [INVALID], question)
    assert "replicas: wrong type" in seen["prompts"][1][-1]["content"]
    assert seen["started"] == question


GOOD = QuizQuestion(question="q", options=["a", "b", "c", "d"], answer=2, explanation="e", source=1)


def test_broken_quiz_questions_are_left_out(run):
    broken = [GOOD.model_copy(update=change) for change in
              ({"options": ["a", "b"]}, {"options": ["a", "a", "b", "c"]}, {"answer": 4}, {"source": 0})]
    checked = QuizCheck(questions=[{"right": [2]}])
    last, _ = run([Plan(kind="quiz", search="pods"), Quiz(questions=[GOOD, *broken]), checked])
    assert len(last["quiz"]) == 1
    assert last["quiz"][0]["source"]["url"] == "https://x/1"


def test_quiz_questions_need_exactly_one_right_answer(run):
    questions = [GOOD.model_copy(update={"question": name}) for name in ("good", "two right", "other", "none")]
    checked = QuizCheck(questions=[{"right": found} for found in ([2], [1, 2], [0], [])])
    last, seen = run([Plan(kind="quiz", search="pods"), Quiz(questions=questions), checked])
    assert [q["question"] for q in last["quiz"]] == ["good"]
    assert "explanation" not in str(seen["prompts"][2])  # The checker doesn't see the solution


def test_shuffling_keeps_the_right_answer():
    assert {(q["options"].index("c") == q["answer"]) for q in (assistant.shuffled(GOOD) for _ in range(20))} == {True}


def test_a_quiz_without_good_questions_is_an_error(run):
    with pytest.raises(NoAnswer):
        run([Plan(kind="quiz", search="pods"), Quiz(questions=[GOOD]), QuizCheck(questions=[])])
