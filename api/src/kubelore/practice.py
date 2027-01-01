"""Practice for the CKA exam. Answers are marked with fixed rules, not by AI, so the same answer always gets the same result."""

import re
from decimal import Decimal
from pathlib import Path

import yaml

from kubelore.validate import check

# How much each part counts in the real exam: https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/
DOMAINS = {"Troubleshooting": 30, "Cluster setup": 25, "Networking": 20, "Workloads": 15, "Storage": 10}
TASKS = {task["id"]: task for task in yaml.safe_load(Path(__file__).with_name("practice.yaml").read_text())}

UNITS = {"": 1, "m": Decimal("0.001"), "k": 10**3, "M": 10**6, "G": 10**9, "T": 10**12,
         "Ki": 2**10, "Mi": 2**20, "Gi": 2**30, "Ti": 2**40}


def amount(value):
    """Makes amounts that mean the same equal, such as 1Gi and 1024Mi."""
    found = re.fullmatch(r"(\d+(?:\.\d+)?)([a-zA-Z]{0,2})", str(value))
    return Decimal(found[1]) * UNITS[found[2]] if found and found[2] in UNITS else value


def matches(wanted, actual, exact=False, in_list=False) -> bool:
    """Does the answer contain everything that's wanted? An empty {} only matches an empty {}.

    exact: lists can't have more items, and the items can't have more settings, such as a second way in.
    """
    if isinstance(wanted, dict):
        if not isinstance(actual, dict) or (not wanted and actual):
            return False
        if exact and in_list and set(actual) != set(wanted):
            return False
        return all(key in actual and matches(value, actual[key], exact, in_list) for key, value in wanted.items())
    if isinstance(wanted, list):
        if not isinstance(actual, list) or (exact and len(actual) != len(wanted)):
            return False
        return all(any(matches(value, item, exact, in_list=True) for item in actual) for value in wanted)
    if isinstance(wanted, bool) or isinstance(actual, bool):
        return wanted is actual
    return wanted == actual or (isinstance(actual, str | int | float) and amount(wanted) == amount(actual))


def with_defaults(actual, default):
    """Fills in what Kubernetes itself would. A default inside a list applies to every item."""
    if isinstance(default, dict) and isinstance(actual, dict):
        return {**default, **{key: with_defaults(value, default.get(key)) for key, value in actual.items()}}
    if isinstance(default, list) and isinstance(actual, list) and default and isinstance(default[0], dict):
        return [with_defaults(item, default[0]) for item in actual]
    return actual


def find(resource: dict, path: str):
    for key in path.split("."):
        resource = resource.get(key) if isinstance(resource, dict) else None
    return resource


def passes(rule: dict, resource: dict) -> bool:
    if "lacks" in rule:
        return not find(resource, rule["lacks"])
    if "missing" in rule:
        return find(resource, rule["missing"]) is None
    wanted, actual = rule["has"], with_defaults(resource, rule.get("default"))
    if rule.get("exact"):
        # Labels such as a selector need exactly these keys: one more label would select other Pods
        for key in ("selector", "nodeSelector", "podSelector"):
            expected = find(wanted, f"spec.{key}")
            if expected is not None and find(actual, f"spec.{key}") != expected:
                return False
    return matches(wanted, actual, rule.get("exact", False))


def mark(task: dict, answer: str) -> dict:
    found = check(answer)
    problems = found["problems"]
    try:
        resources = [r for r in yaml.safe_load_all(answer) if isinstance(r, dict)]
    except (yaml.YAMLError, RecursionError, ValueError):
        resources = []
    # The rules below are the only check for a kind that the validator has no schema for
    valid = found["status"] == "valid" or (found["status"] == "unchecked" and task.get("no_schema", False))
    if not valid and not problems:
        problems = ["Every part needs an apiVersion and a kind that belong to Kubernetes."]

    results = []
    for rule in task["checks"]:
        kind, name = rule["in"].split("/")
        named = [r for r in resources if r.get("kind") == kind and find(r, "metadata.name") == name]
        ok = any(passes(rule, r) for r in named)
        results.append({"says": rule["says"], "ok": ok, "note": "" if named else f"There's no {kind} called {name}."})
    return {"passed": valid and all(r["ok"] for r in results), "results": results,
            "problems": problems}


def overview(progress: dict[str, bool]) -> dict:
    """progress: for each task that was tried, whether it was solved."""
    parts = []
    for name, weight in DOMAINS.items():
        tasks = [{"id": t["id"], "title": t["title"], "minutes": t["minutes"], "tried": t["id"] in progress,
                  "solved": progress.get(t["id"], False)} for t in TASKS.values() if t["domain"] == name]
        parts.append({"name": name, "weight": weight, "tasks": tasks})

    # Next comes the part where the most exam points are still missing
    def points_missing(part):
        return part["weight"] * sum(not t["solved"] for t in part["tasks"]) / len(part["tasks"])

    weakest = max(parts, key=points_missing)
    return {"parts": parts, "next": next((t["id"] for t in weakest["tasks"] if not t["solved"]), None)}
