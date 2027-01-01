"""Failing Pods with their events, logs, cause and fix (Apache 2.0).

https://huggingface.co/datasets/Sandeshparjanya/k8s-pod-failure-rca
Only the training part is used. Its exams are kept apart, to test Kubelore with.
"""

import json
import re
from pathlib import Path


def evidence(bundle: str) -> str:
    """The lines that say what went wrong, without the parts that every healthy Pod has too."""
    wanted = re.compile(r"reason=|Warning|error|fail|denied|not found|exit|kill|refused|invalid|cannot", re.IGNORECASE)
    lines = [re.sub(r"\s+", " ", line).strip()[:240] for line in bundle.splitlines() if wanted.search(line)]
    return "\n".join(dict.fromkeys(lines))[:900]


def read(file: Path) -> list[dict]:
    passages, seen = [], set()
    for line in file.read_text().splitlines():
        row = json.loads(line)
        found = json.loads(row["completion"])
        # The same scenario was recorded many times
        if found["root_cause"] in seen:
            continue
        seen.add(found["root_cause"])
        proof = evidence(row["prompt"].split("=== DIAGNOSTIC BUNDLE ===", 1)[-1])
        passages.append({
            "source": "failure",
            "title": found["category"].replace("_", " ").capitalize().replace("Oom killed", "Out of memory (OOMKilled)"),
            "heading": "",
            "author": "",
            "url": "https://huggingface.co/datasets/Sandeshparjanya/k8s-pod-failure-rca",
            "content": f"Seen:\n{proof}\n\nCause: {found['root_cause']}\n\nFix: {found['fix']}",
            "lookup": proof,
        })
    return passages
