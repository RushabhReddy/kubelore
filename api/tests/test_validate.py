import json
from types import SimpleNamespace

import pytest

from kubelore import validate
from kubelore.validate import check, pasted_yaml, yaml_blocks

POD = "apiVersion: v1\nkind: Pod\n"


@pytest.fixture
def kubeconform(monkeypatch):
    def reply(*resources):
        monkeypatch.setattr(validate.subprocess, "run",
                            lambda *_, **__: SimpleNamespace(stdout=json.dumps({"resources": list(resources)})))
    return reply


def test_finds_yaml_blocks_only():
    assert yaml_blocks("a\n```yaml\nx: 1\n```\n```bash\nls\n```\n  ```yml\n  y: 2\n  ```") == ["x: 1\n", "  y: 2\n"]


def test_valid(kubeconform):
    kubeconform({"status": "statusValid"})
    assert check(POD)["status"] == "valid"


def test_invalid_says_where(kubeconform):
    kubeconform({"kind": "Pod", "name": "web", "status": "statusInvalid",
                 "validationErrors": [{"path": "/spec", "msg": "missing containers"}]})
    assert check(POD) == {"status": "invalid", "problems": ["Pod web: /spec: missing containers"]}


def test_custom_resources_are_not_called_valid(kubeconform):
    kubeconform({"status": "statusValid"}, {"status": "statusSkipped", "version": "argoproj.io/v1alpha1"})
    assert check(POD)["status"] == "unchecked"


@pytest.mark.parametrize("version", ["extensions/v1beta1", "v2", "networking.k8s.io/v1beta1"])
def test_removed_versions_are_mistakes(kubeconform, version):
    kubeconform({"status": "statusSkipped", "version": version, "kind": "Ingress", "name": "web"})
    assert "removed" in check(POD)["problems"][0]


def test_broken_yaml():
    assert check("a: [1")["status"] == "invalid"


@pytest.mark.parametrize("text", ["replicaCount: 2", "- a", ""])
def test_files_without_a_schema_are_unchecked(text):
    assert check(text)["status"] == "unchecked"


def test_finds_pasted_yaml():
    assert pasted_yaml(f"Help!\n{POD}") == POD
    assert pasted_yaml(f"```yaml\n{POD}```") == POD
    assert pasted_yaml("What kind: of question is this") is None


@pytest.mark.parametrize(("version", "kind", "status"), [
    ("apiextensions.k8s.io/v1", "CustomResourceDefinition", "unchecked"),
    ("apiextensions.k8s.io/v1beta1", "CustomResourceDefinition", "invalid"),
])
def test_kinds_without_a_schema_are_not_called_mistakes(kubeconform, version, kind, status):
    kubeconform({"status": "statusSkipped", "version": version, "kind": kind, "name": "x"})
    assert check(POD)["status"] == status


@pytest.mark.parametrize("text", ["[" * 5900, "day: 2026-99-99"])
def test_files_that_break_the_reader_are_mistakes(text):
    assert check(text)["status"] == "invalid"
