import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

import docs
import failures
import stackoverflow


def test_docs_markup_is_removed_and_examples_included(tmp_path):
    (tmp_path / "pods").mkdir()
    (tmp_path / "pods/a.yaml").write_text("kind: Pod")
    (tmp_path.parent / "secret.txt").write_text("no")
    text = docs.clean('A {{< glossary_tooltip text="Pod" term_id="pod" >}}.\n{{% code_sample file="pods/a.yaml" %}}\n'
                      '{{< note >}}Hi{{< /note >}}{{% code_sample file="../secret.txt" %}}', tmp_path)
    assert text == "A Pod.\n```yaml\nkind: Pod\n```\nHi"


def test_docs_comments_in_code_are_not_headings():
    found = list(docs.sections("intro\n## Real one {#real}\n```\n## a comment\n```"))
    assert [(heading, anchor) for heading, anchor, _ in found] == [("", ""), ("Real one", "real")]


def test_docs_are_split_without_losing_text():
    text = "\n\n".join(["word " * 100] * 5)
    pieces = list(docs.split(text, 600))
    assert all(len(p) <= 600 for p in pieces)
    assert "".join(pieces).split() == text.split()


def test_stackoverflow_html_becomes_text():
    html = "<p>Use <code>kubectl</code> &amp; wait</p>\n<pre><code>a: &lt;b&gt;\n  c: 1\n</code></pre>"
    assert stackoverflow.text_of(html) == "Use `kubectl` & wait\n```\na: <b>\n  c: 1\n```"


def test_shortened_code_is_closed():
    assert stackoverflow.shorten("a\n```\n" + "line\n" * 50, 60).count("```") == 2


def test_repeated_failures_are_kept_once(tmp_path):
    row = {"prompt": "x=== DIAGNOSTIC BUNDLE ===\nphase: Running\nreason=OOMKilled",
           "completion": json.dumps({"category": "oom_killed", "root_cause": "memory", "fix": "more"})}
    file = tmp_path / "train.jsonl"
    file.write_text("\n".join([json.dumps(row)] * 2))
    [passage] = failures.read(file)
    assert passage["title"] == "Out of memory (OOMKilled)"
    assert "phase" not in passage["content"]


def test_outdated_answers_are_left_out():
    old = ("apiVersion: extensions/v1beta1\nkind: Ingress", "kubectl get sa x -o jsonpath='{.secrets[0].name}'", "Run helm init")
    fine = ("apiVersion: networking.k8s.io/v1", "extensions/v1beta1 was removed, use networking.k8s.io/v1", "kubectl get secrets")
    assert all(stackoverflow.OUTDATED.search(text) for text in old)
    assert not any(stackoverflow.OUTDATED.search(text) for text in fine)
