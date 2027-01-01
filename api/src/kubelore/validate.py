"""Checks YAML against the official Kubernetes schemas with kubeconform."""

import json
import re
import subprocess

import yaml

from kubelore.config import config

# Groups that are part of Kubernetes itself. Everything else comes from add-ons, such as Argo CD.
BUILT_IN = {"", "apps", "batch", "autoscaling", "policy", "extensions"} | {
    f"{name}.k8s.io" for name in (
        "admissionregistration", "apiextensions", "apiregistration", "authentication", "authorization",
        "certificates", "coordination", "discovery", "events", "flowcontrol.apiserver", "networking", "node",
        "rbac.authorization", "resource", "scheduling", "storage")}

# These exist, but the schema collection has no file for them
NO_SCHEMA = {("apiextensions.k8s.io/v1", "CustomResourceDefinition"), ("v1", "List")}

BLOCK = re.compile(r"^[ \t]*```(?:ya?ml)[^\n]*\n(.*?)^[ \t]*```", flags=re.DOTALL | re.MULTILINE | re.IGNORECASE)


def yaml_blocks(markdown: str) -> list[str]:
    return BLOCK.findall(markdown)


def check(text: str) -> dict:
    """Returns a status (valid, invalid or unchecked) and the problems found."""
    try:
        documents = [d for d in yaml.safe_load_all(text) if d is not None]
    except yaml.YAMLError as error:
        return {"status": "invalid", "problems": [f"Not valid YAML: {str(error)[:300]}"]}
    except (RecursionError, ValueError):  # Thousands of brackets, or a date such as 2026-99-99
        return {"status": "invalid", "problems": ["Not valid YAML: it can't be read."]}

    # Helm values, Kustomize patches and short extracts have no schema to check against.
    if not documents or not all(isinstance(d, dict) and d.get("apiVersion") and d.get("kind") for d in documents):
        return {"status": "unchecked", "problems": []}

    command = [
        "kubeconform", "-strict", "-verbose", "-output", "json", "-ignore-missing-schemas",
        "-kubernetes-version", config.KUBERNETES_VERSION,
        "-schema-location", config.SCHEMAS_DIR + "/{{ .ResourceKind }}{{ .KindSuffix }}.json", "-",
    ]
    try:
        run = subprocess.run(command, input=text, capture_output=True, text=True, timeout=10, check=False)
        resources = json.loads(run.stdout)["resources"]
    except (OSError, subprocess.TimeoutExpired, ValueError, KeyError):
        return {"status": "unchecked", "problems": []}

    problems = []
    for resource in resources:
        if resource["status"] in ("statusInvalid", "statusError"):
            details = [f"{e['path']}: {e['msg']}" for e in resource.get("validationErrors") or []
                       if e["msg"] != "validation failed"]
            problems += [f"{resource.get('kind', '')} {resource.get('name', '')}: {d}"
                         for d in details or [resource.get("msg", "not valid")]]
        elif resource["status"] == "statusSkipped":
            version = resource.get("version", "")
            group = version.rsplit("/", 1)[0] if "/" in version else ""
            if group in BUILT_IN and (version, resource.get("kind")) not in NO_SCHEMA:
                problems.append(f"{resource.get('kind', '')} {resource.get('name', '')}: {version} doesn't have this "
                                f"kind in Kubernetes {config.KUBERNETES_VERSION}. It was removed or never existed.")
    if problems:
        return {"status": "invalid", "problems": problems[:10]}
    # Custom resources, such as Argo CD's, aren't part of Kubernetes itself.
    if not resources or any(resource["status"] == "statusSkipped" for resource in resources):
        return {"status": "unchecked", "problems": []}
    return {"status": "valid", "problems": []}


def pasted_yaml(question: str) -> str | None:
    """Finds a Kubernetes file that someone pasted into their question."""
    for block in yaml_blocks(question):
        if "apiVersion" in block or "kind" in block:
            return block
    found = re.search(r"^(?:apiVersion|kind):.*", question, flags=re.DOTALL | re.MULTILINE)
    return found[0] if found else None
