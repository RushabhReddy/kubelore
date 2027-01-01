"""Hides likely passwords, tokens and keys before a message is saved or sent to an AI service.

It works with fixed rules, so it can't find everything. HIDDEN is plain text, so a YAML file stays valid.
"""

import re

MARK = "HIDDEN"
FLAGS = re.IGNORECASE | re.MULTILINE

# The end of a name, so DB_PASSWORD counts but secretName and tokenExpirationSeconds don't
NAME = (r"[\w.-]{0,60}(?:password|passwd|passphrase|pwd|[_-]pass|secret|token|credentials?"
        r"|(?:api|access|private|secret|encryption|signing|auth|account)[_-]?key)")
VALUE = r"""(?:"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|[^\s"',;&}\]]+)"""

# Keys that can be recognised anywhere by how they look
KNOWN = re.compile(r"""
    -----BEGIN[ ][A-Z ]*PRIVATE[ ]KEY-----.*?(?:-----END[ ][A-Z ]*PRIVATE[ ]KEY-----|\Z)
  | \beyJ[\w-]{8,}\.[\w-]{8,}(?:\.[\w-]*)?                                     # JSON web tokens
  | \b(?:AKIA|ASIA)[A-Z0-9]{16}\b                                              # AWS
  | \bAIza[\w-]{30,} | \bya29\.[\w-]{20,}                                      # Google
  | \bgh[pousr]_\w{30,} | \bgithub_pat_\w{30,} | \bglpat-[\w-]{20,}            # GitHub, GitLab
  | \b(?:gsk|hf|npm|dop_v1|sk_live|rk_live)_\w{20,} | \bsk-[\w-]{20,}          # Groq, Hugging Face and others
  | \bxox[abeoprs]-[\w-]{10,} | \bhv[sb]\.[\w-]{20,}                           # Slack, Vault
""", re.DOTALL | re.VERBOSE)

RULES = [re.compile(pattern, FLAGS) for pattern in (
    r"(\bauthorization[\"']?\s*[:=]\s*[\"']?(?:bearer|basic|token)\s+)([^\s\"',]+)()",
    r"(\b[a-z][a-z0-9+.-]*://[^\s:/@]*:)([^\s@/]+)(@)",                        # postgres://user:password@host
    rf"(--{NAME}[ =])({VALUE})()",                                             # --password=x
    rf"((?<![\w.-]){NAME}=)({VALUE})()",                                       # PASSWORD=x
    rf"(^[ \t]*(?:-[ \t]+)?{NAME}[ \t]*:[ \t]+)({VALUE})()",                   # password: x
    # "password": "x". Only with quotes, because logs say things like: volume "tls-secret" : secret not found
    rf"([\"']{NAME}[\"'][ \t]*:[ \t]*)(\"(?:[^\"\\\n]|\\.)*\"|'[^'\n]*'|\d+)()",
    rf"(\bname:[ \t]*[\"']?{NAME}[\"']?[ \t]*\n[ \t]*value:[ \t]*)({VALUE})()",  # an environment variable in YAML
    rf"(\"name\":\s*\"{NAME}\",\s*\"value\":\s*)({VALUE})()",                  # the same in JSON
)]
# Not secrets: placeholders, variables, and descriptions such as <set to the key 'x' in secret 'y'>
HARMLESS = re.compile(r"""["']?(?:[<$*|>{\[].*|true|false|null|none|nil|~|change[_-]?me|redacted|hidden|)["']?""",
                      re.IGNORECASE | re.DOTALL)


def hide_secrets(text: str) -> tuple[str, int]:
    """Returns the text without secrets, and how many were hidden."""
    count = 0

    def hide(match):
        nonlocal count
        before, value, after = match.groups()
        if HARMLESS.fullmatch(value):
            return match[0]
        count += 1
        quote = value[0] if value[0] in "\"'" else ""
        return f"{before}{quote}{MARK}{quote}{after}"

    def hide_known(match):
        nonlocal count
        count += 1
        return MARK

    # Secret files first: every value in them counts, whatever its name is
    parts = re.split(r"(^---[^\n]*\n)", text, flags=re.MULTILINE)
    for i, part in enumerate(parts):
        if re.search(r"""\bkind["']?\s*:\s*["']?Secret\b""", part):
            parts[i], found = hide_secret_file(part)
            count += found
    text = KNOWN.sub(hide_known, "".join(parts))
    for rule in RULES:
        text = rule.sub(hide, text)
    return text, count


def hide_secret_file(text: str) -> tuple[str, int]:
    count = 0

    def hide_json(match):
        nonlocal count
        hidden, found = re.subn(rf'(:\s*)"(?!{MARK}")(?:[^"\\]|\\.)+"', rf'\1"{MARK}"', match[0][match[0].index("{"):])
        count += found
        return match[0][:match[0].index("{")] + hidden

    text = re.sub(r'"(?:data|stringData)"\s*:\s*\{[^{}]*\}', hide_json, text)

    lines, inside, entry = [], None, None
    for line in text.split("\n"):
        indent = len(line) - len(line.lstrip())
        if inside is not None and line.strip():
            if indent <= inside:
                inside = entry = None
            elif entry is not None and indent > entry:
                continue  # More lines of a value that's already hidden
            elif found := re.match(r"(\s*[^\s:#][^:]*:)\s*\S", line):
                count += line != f"{found[1]} {MARK}"
                line, entry = f"{found[1]} {MARK}", indent
        if inside is None and re.match(r"\s*(?:data|stringData):\s*$", line):
            inside = indent
        lines.append(line)
    return "\n".join(lines), count
