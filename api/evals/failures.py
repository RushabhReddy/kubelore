"""Measures how often Kubelore finds the real cause of a failing Pod.

Uses the exams from https://huggingface.co/datasets/Sandeshparjanya/k8s-pod-failure-rca, which aren't in Kubelore's
data, with one recording of each failure. exam_v2 is the harder one. A second AI compares each answer with the known cause, so
read the answers too before you trust the score. It makes 3 or 4 AI calls for each failure.

Usage, with the app running: python failures.py <exam.jsonl> <results.json> [every]
every=2 uses every second failure, to stay within free limits.
"""

import json
import sys
import time
from pathlib import Path

from pydantic import BaseModel

from kubelore import db
from kubelore.assistant import respond
from kubelore.config import config
from kubelore.llm import NoAnswer, ask

JUDGE = """You grade an answer about a failing Kubernetes Pod.

Known cause: {cause}

same_cause is true only if the answer gives this cause as its main or most likely one. It's false if the answer names
another cause first, only lists it among several possibilities, or says it can't tell.
reason: one short sentence."""


class Grade(BaseModel):
    same_cause: bool
    reason: str


def main(exam: str, results: str, every: str = "1"):
    db.pool.open(wait=True)
    cases = {}
    for line in Path(exam).read_text().splitlines():
        row = json.loads(line)
        cases.setdefault(row["variant"], row)
    graded = []
    for name, row in list(cases.items())[:: int(every)]:
        bundle = row["prompt"].split("=== DIAGNOSTIC BUNDLE ===", 1)[1].split("=== END BUNDLE ===")[0].strip()
        cause = json.loads(row["completion"])["root_cause"]
        try:
            answer = list(respond(f"Why is this Pod failing?\n\n{bundle[:7000]}", f"eval-{time.time()}", "eval"))[-1]["answer"]
            grade = ask(config.QUICK_MODELS, [{"role": "system", "content": JUDGE.format(cause=cause)},
                                            {"role": "user", "content": answer}], result=Grade, max_tokens=1000)
        except NoAnswer:
            print("SKIP", name, flush=True)
            continue
        graded.append({"name": name, "cause": cause, "answer": answer, **grade.model_dump()})
        print("PASS" if grade.same_cause else "FAIL", name, "|", grade.reason, flush=True)
        Path(results).write_text(json.dumps(graded, indent=2))
        time.sleep(15)  # Free plans limit tokens per minute
    print(f"{sum(g['same_cause'] for g in graded)} of {len(graded)} correct")
    with db.pool.connection() as connection:
        connection.execute("DELETE FROM messages WHERE thread_id IN (SELECT id FROM chats WHERE owner = 'eval')")
        connection.execute("DELETE FROM chats WHERE owner = 'eval'")


if __name__ == "__main__":
    main(*sys.argv[1:])
