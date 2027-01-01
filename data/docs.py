"""Turns the official Kubernetes docs into short pieces of text that can be searched."""

import re
from pathlib import Path

SECTIONS = ["concepts", "tasks", "tutorials", "setup", "reference/kubectl", "reference/access-authn-authz",
            "reference/labels-annotations-taints", "reference/networking", "reference/node"]
MAX_CHARS = 1500


def clean(text: str, examples: Path) -> str:
    """Removes the website's own markup and puts example files where they're mentioned."""

    def example(match):
        file = (examples / match[1].lstrip("/")).resolve()
        if not file.is_relative_to(examples.resolve()) or not file.is_file():
            return ""
        return f"```{file.suffix.lstrip('.')}\n{file.read_text()}\n```"

    text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
    text = re.sub(r"\{\{[<%]\s*(?:code_sample|code|codenew)\s[^}]*?file=\"([^\"]+)\"[^}]*\}\}", example, text)
    text = re.sub(r"\{\{[<%]\s*glossary_tooltip\s[^}]*?text=\"([^\"]+)\"[^}]*\}\}", r"\1", text)
    text = re.sub(r"\{\{[<%]\s*glossary_tooltip\s[^}]*?term_id=\"([^\"]+)\"[^}]*\}\}", r"\1", text)
    text = re.sub(r"\{\{[<%].*?[%>]\}\}", "", text, flags=re.DOTALL)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def slug(heading: str) -> str:
    return re.sub(r"\s+", "-", re.sub(r"[^\w\s-]", "", heading.lower()).strip())


def sections(text: str):
    """Yields (heading, anchor, text). A # inside a code block is a comment, not a heading."""
    heading, anchor, lines, fenced = "", "", [], False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
        match = None if fenced else re.match(r"#{2,4}\s+(.+?)\s*(?:\{#([\w.-]+)[^}]*\})?\s*$", line)
        if match:
            yield heading, anchor, "\n".join(lines).strip()
            heading, anchor, lines = match[1], match[2] or slug(match[1]), []
        else:
            lines.append(line)
    yield heading, anchor, "\n".join(lines).strip()


def split(text: str, limit: int = MAX_CHARS):
    """Splits long text between paragraphs where possible."""
    piece = ""
    for paragraph in re.split(r"\n\n", text):
        if piece and len(piece) + len(paragraph) > limit:
            yield piece
            piece = ""
        while len(paragraph) > limit:
            cut = paragraph.rfind("\n", 1, limit)
            cut = cut if cut > 0 else limit
            yield paragraph[:cut]
            paragraph = paragraph[cut:].lstrip("\n")
        piece = f"{piece}\n\n{paragraph}" if piece else paragraph
    if piece:
        yield piece


def page_chunks(path: Path, docs: Path, examples: Path):
    raw = path.read_text()
    front = re.match(r"---\n(.*?)\n---\n", raw, flags=re.DOTALL)
    title = re.search(r"^title:\s*(.+)$", front[1], flags=re.MULTILINE) if front else None
    if not title:
        return
    page = path.relative_to(docs).with_suffix("")
    page = page.parent if page.name in ("_index", "index") else page
    url = f"https://kubernetes.io/docs/{page.as_posix()}/".lower()
    name = title[1].strip().strip("\"'")
    for heading, anchor, text in sections(clean(raw[front.end():], examples)):
        if heading.lower().replace("’", "'") in ("what's next", "whatsnext") or len(text) < 60:
            continue
        for piece in split(text):
            yield {"url": f"{url}#{anchor}" if anchor else url, "title": name, "heading": heading, "content": piece}


def read(checkout: Path) -> list[dict]:
    content = checkout / "content/en"
    docs, examples = content / "docs", content / "examples"
    return [
        {"source": "docs", "author": "", **chunk, "lookup": f"{chunk['title']}: {chunk['heading']}\n{chunk['content']}"}
        for section in SECTIONS
        for path in sorted((docs / section).rglob("*.md"))
        for chunk in page_chunks(path, docs, examples)
    ]
