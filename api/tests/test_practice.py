import pytest
import yaml

from kubelore import practice
from kubelore.practice import DOMAINS, TASKS, amount, mark, overview

each_task = pytest.mark.parametrize("task", TASKS.values(), ids=TASKS)


@pytest.fixture(autouse=True)
def valid(monkeypatch):
    """The real validator is only in the container, where evals/practice.py uses it."""
    monkeypatch.setattr(practice, "check", lambda text: {"status": "valid", "problems": []})


@each_task
def test_the_solution_passes(task):
    assert mark(task, task["solution"])["passed"], mark(task, task["solution"])


@each_task
def test_the_starting_file_does_not_pass(task):
    assert task["domain"] in DOMAINS
    assert not mark(task, task.get("starter", ""))["passed"]


@each_task
def test_every_check_can_fail(task):
    """Removing one thing at a time from the solution should fail each check at least once."""
    failed = set()

    def without(value, path=()):
        if isinstance(value, dict | list):
            keys = list(value) if isinstance(value, dict) else range(len(value))
            for key in keys:
                yield (*path, key)
                yield from without(value[key], (*path, key))

    for path in without(list(yaml.safe_load_all(task["solution"]))):
        answer = list(yaml.safe_load_all(task["solution"]))
        parent = answer
        for key in path[:-1]:
            parent = parent[key]
        del parent[path[-1]]
        failed |= {r["says"] for r in mark(task, yaml.safe_dump_all(answer))["results"] if not r["ok"]}
    assert failed == {rule["says"] for rule in task["checks"]}


@pytest.mark.parametrize(("task", "old", "new", "passed"), [
    ("fix-memory", "256Mi", "0.25Gi", True),
    ("fix-memory", "512Mi", "512M", False),
    ("service", "targetPort: 3000", "targetPort: 3000\n  type: LoadBalancer", False),
    ("service", "app: orders", "app: orders\n    tier: web", False),
    ("role", "verbs: [get, list, watch]", "verbs: [watch, list, get]", True),
    ("role", "verbs: [get, list, watch]", "verbs: [get, list, watch, delete]", False),
    ("role", "verbs: [get, list, watch]", 'verbs: ["*"]', False),
    ("gateway", "    - backendRefs:", "    - matches: [{path: {type: PathPrefix, value: /}}]\n      backendRefs:", True),
    ("gateway", "    - backendRefs:", "    - matches: [{path: {type: PathPrefix, value: /cart}}]\n      backendRefs:", False),
    ("gateway", "    - shop.example.com", "    - shop.example.com\n    - example.com", False),
    ("deny-all", "policyTypes: [Ingress]", "policyTypes: [Ingress, Egress]", False),
    ("deny-all", "policyTypes: [Ingress]", "policyTypes: [Ingress]\n  ingress: [{}]", False),
    ("deny-all", "  policyTypes: [Ingress]\n", "", True),
    ("allow-frontend", "- protocol: TCP\n          port", "- port", True),
    ("allow-frontend", "      ports:", "        - podSelector: {}\n      ports:", False),
    ("allow-frontend", "- podSelector:", "- namespaceSelector: {}\n          podSelector:", False),
    ("allow-frontend", "port: 8080", "port: 8080\n          endPort: 9000", False),
    ("allow-frontend", "app: api\n", "app: api\n      tier: web\n", False),
    ("toleration", "      operator: Equal\n", "", True),
    ("toleration", "operator: Equal", "operator: Exists", False),
    ("claim", "accessModes", 'storageClassName: ""\n  accessModes', False),
    ("storage-class", '"true"', "true", False),
])
def test_marking_is_fair(task, old, new, passed):
    solution = TASKS[task]["solution"]
    assert old in solution
    assert mark(TASKS[task], solution.replace(old, new))["passed"] is passed


@pytest.mark.parametrize("answer", ["", "a: [", "text", "- a\n- b", "kind: Pod\nmetadata: text", "kind: [Pod]"])
def test_strange_answers_do_not_break_marking(answer):
    assert not mark(TASKS["role"], answer)["passed"]


def test_an_invalid_file_never_passes(monkeypatch):
    monkeypatch.setattr(practice, "check", lambda text: {"status": "invalid", "problems": ["typo"]})
    result = mark(TASKS["role"], TASKS["role"]["solution"])
    assert not result["passed"]
    assert result["problems"] == ["typo"]


def test_amounts():
    assert amount("500m") == amount("0.5")
    assert amount("1Gi") == amount("1024Mi") != amount("1G")
    assert amount("web") == "web"


def test_the_next_task_is_where_most_points_are_missing():
    assert TASKS[overview({})["next"]]["domain"] == "Troubleshooting"
    solved = {i: True for i, t in TASKS.items() if t["domain"] == "Troubleshooting"}
    assert TASKS[overview(solved)["next"]]["domain"] == "Cluster setup"
    assert overview(dict.fromkeys(TASKS, True))["next"] is None
    assert overview({"role": False})["next"] is not None


@pytest.mark.parametrize(("task", "passed"), [("custom-resource", True), ("role", False)])
def test_unchecked_files_only_pass_where_no_schema_exists(monkeypatch, task, passed):
    monkeypatch.setattr(practice, "check", lambda text: {"status": "unchecked", "problems": []})
    assert mark(TASKS[task], TASKS[task]["solution"])["passed"] is passed
