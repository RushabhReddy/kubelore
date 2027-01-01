"""Real questions with their best answer from Stack Overflow (CC BY-SA 4.0), up to 2023.

https://huggingface.co/datasets/mcipriano/stackoverflow-kubernetes-questions
"""

import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote_plus

from pyarrow import parquet

# Answers with these no longer work, and an AI would repeat them
OUTDATED = re.compile(r"""
    apiVersion:\s*["']?(?:extensions/v1beta1 | apps/v1beta[12] | batch/v1beta1 | batch/v2alpha1 | policy/v1beta1
      | autoscaling/v2beta[12] | (?:networking|rbac\.authorization|apiextensions|storage|admissionregistration
      | certificates)\.k8s\.io/v1(?:alpha|beta)1)                                  # removed versions
  | \.secrets\[                                                                   # tokens of service accounts
  | PodSecurityPolic | \bheapster\b | \btiller\b | helm\ init\b
  | --generator= | kubectl\ rolling-update | \bget\b.*\ --export\b
""", re.IGNORECASE | re.VERBOSE)


class Text(HTMLParser):
    """Keeps the text of a post, with its code blocks marked as code."""

    def __init__(self):
        super().__init__()
        self.parts, self.code = [], False

    def handle_starttag(self, tag, attrs):
        if tag == "pre":
            self.parts.append("\n```\n")
            self.code = True
        elif tag == "code" and not self.code:
            self.parts.append("`")
        elif tag == "li":
            self.parts.append("\n- ")
        elif tag in ("p", "br", "h1", "h2", "h3"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag == "pre":
            self.parts.append("\n```\n")
            self.code = False
        elif tag == "code" and not self.code:
            self.parts.append("`")
        elif tag == "p":
            self.parts.append("\n")

    def handle_data(self, data):
        self.parts.append(data)


def text_of(html: str) -> str:
    parser = Text()
    parser.feed(html or "")
    parser.close()
    text = "".join(parser.parts).replace("\r", "").replace("\x00", "")
    return re.sub(r"\n{3,}", "\n\n", re.sub(r"\n+```\n+", "\n```\n", text)).strip()


def shorten(text: str, limit: int) -> str:
    """Cuts at the end of a line, and closes a code block that was cut in half."""
    if len(text) <= limit:
        return text
    cut = text[:limit]
    cut = cut[: cut.rfind("\n")] if "\n" in cut[limit // 2:] else cut
    return cut + ("\n```" if cut.count("```") % 2 else "") + "\n(shortened)"


def title_of(question: str) -> str:
    words = re.sub(r"```.*?(```|$)", " ", question, flags=re.DOTALL).replace("`", "").split()
    first = re.split(r"(?<=[.?!])\s", " ".join(words))[0]
    return first if len(first) <= 100 else first[:100].rsplit(" ", 1)[0] + "…"


def read(file: Path) -> list[dict]:
    passages = []
    for row in parquet.read_table(file).to_pylist():
        question, answer = text_of(row["Question"]), text_of(row["Answer"])
        title = title_of(question)
        # Very short answers are mostly "this worked, thanks" or a link
        if len(answer) < 120 or len(title) < 15 or OUTDATED.search(answer):
            continue
        passages.append({
            "source": "stackoverflow",
            "title": title,
            "heading": "",
            "author": row["AnswerAuthor"] or "",
            # The dataset has no links, so this searches for the question instead
            "url": "https://stackoverflow.com/search?q=" + quote_plus("[kubernetes] " + " ".join(title.split()[:12])),
            "content": f"Question: {shorten(question, 900)}\n\nAnswer: {shorten(answer, 1500)}",
            # People search with their problem, so only the question decides what's similar
            "lookup": question[:500],
        })
    return passages
