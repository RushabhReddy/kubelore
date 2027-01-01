"""Marks every CKA practice task with the real validator: solutions must pass, starting files must not.

Usage, with the app running: docker compose exec -T api python - < evals/practice.py
"""

from kubelore.practice import TASKS, mark

wrong = [i for i, task in TASKS.items() if not mark(task, task["solution"])["passed"]]
wrong += [f"{i} (start)" for i, task in TASKS.items() if mark(task, task.get("starter") or "x")["passed"]]
print(f"{len(TASKS)} tasks.", "All correct" if not wrong else f"Wrong: {wrong}")
raise SystemExit(bool(wrong))
