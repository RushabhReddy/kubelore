import pytest

from kubelore import interview
from kubelore.assistant import Feedback, Plan

ALL = [q for topics in interview.SUBJECTS.values() for found in topics.values() for q in found]
FIRST = interview.SUBJECTS["linux"]["disks"][0]


def asked(question, mark=interview.ASKED):
    return {"role": "assistant", "content": f"**{question}**\n{mark} {question}"}


def reply(feedback="Good.", follow_up="And then?", gave_up=False):
    return Feedback(gave_up=gave_up, feedback=feedback, strong_answer="I'd run df.\n\nThen du.", follow_up=follow_up)


def test_every_question_is_complete_and_there_once():
    assert all(set(q) == {"question", "answer"} and q["question"].strip() and q["answer"].strip() for q in ALL)
    assert len({q["question"] for q in ALL}) == len(ALL)


def test_a_subject_or_one_of_its_topics_can_be_chosen():
    assert interview.questions("linux disks") == interview.SUBJECTS["linux"]["disks"]
    assert len(interview.questions("Linux")) == sum(map(len, interview.SUBJECTS["linux"].values()))
    assert interview.questions("aws networking") == interview.SUBJECTS["aws"]["networking"]
    assert interview.questions("devops") == ALL
    assert interview.questions("disk") == interview.SUBJECTS["linux"]["disks"]
    assert interview.questions("jenkins") == []


def test_the_closest_question_is_found_without_a_subject():
    assert interview.closest("how would i answer what is zombie proces")[0]["question"].startswith("What is a zombie process")
    assert interview.closest("xyz") == []


def test_giving_up_shows_the_answer_and_goes_on(run):
    earlier = [asked(FIRST["question"]), {"role": "user", "content": "no idea"}]
    last, _ = run([Plan(kind="interview_reply", search="linux disks"), reply(gave_up=True)], question="no idea", earlier=earlier)
    assert last["answer"].startswith("No problem.\n\n**How you could say it:**\n\n> I'd run df.\n>\n> Then du.")
    assert "Follow-up" not in last["answer"] and FIRST["question"] not in last["answer"]


def test_an_interview_starts_with_a_question_from_the_list(run):
    last, seen = run([Plan(kind="interview", search="linux disks")])
    assert any(q["question"] in last["answer"] for q in interview.SUBJECTS["linux"]["disks"])
    assert interview.ASKED not in last["answer"]  # Only the AI sees the mark
    assert len(seen["prompts"]) == 1


def test_no_question_comes_twice():
    questions = interview.SUBJECTS["linux"]["files"]
    messages = [asked(q["question"]) for q in questions[1:]]
    assert interview.pick("linux files", messages) == questions[0]
    assert interview.pick("linux files", [*messages, asked(questions[0]["question"])]) is None


def test_an_answer_is_compared_with_the_checked_one(run):
    earlier = [{"role": "user", "content": "interview me"}, asked(FIRST["question"]), {"role": "user", "content": "df -h"}]
    last, seen = run([Plan(kind="interview_reply", search="linux disks"), reply(feedback="Good.", follow_up="And then?")],
                     question="df -h", earlier=earlier)
    assert FIRST["answer"] in seen["prompts"][1][0]["content"]
    assert last["answer"].startswith("Good.") and last["answer"].endswith("**Follow-up:** And then?")


def test_after_the_follow_up_comes_a_new_question(run):
    earlier = [asked(FIRST["question"]), {"role": "user", "content": "df -h"}, asked("And then?", interview.FOLLOW_UP),
               {"role": "user", "content": "du"}]
    last, seen = run([Plan(kind="interview_reply", search="linux disks"), reply(feedback="Right.", follow_up="More?")],
                     question="du", earlier=earlier)
    assert "The question: And then?" in seen["prompts"][1][0]["content"]
    assert "More?" not in last["answer"] and FIRST["question"] not in last["answer"]
    assert any(q["question"] in last["answer"] for q in interview.SUBJECTS["linux"]["disks"])


@pytest.mark.parametrize("kind", ["interview", "interview_reply"])
def test_a_subject_without_questions_is_said_honestly(run, kind):
    last, _ = run([Plan(kind=kind, search="jenkins")])
    assert "only practise interviews about **AWS, Docker, Kubernetes, Linux, Terraform**" in last["answer"]


def test_how_to_say_it_uses_the_checked_answers(run):
    last, seen = run([Plan(kind="interview_answer", search="linux disks"), "> I'd run df."], question=FIRST["question"])
    assert last["answer"] == "> I'd run df."
    assert FIRST["answer"] in seen["prompts"][1][0]["content"]
