#!/usr/bin/env python3
"""Stops AI tools from reading or writing credentials.

Runs before every tool call (Claude Code: .claude/settings.json, OpenCode: .opencode/plugins/block-secrets.js).
Reads {"tool_name", "tool_input", "cwd"} as JSON on stdin. Exit 0 allows the call, exit 2 blocks it.
Messages name the rule only, never the matched text. Tests: python3 .claude/hooks/test_block_secrets.py
"""
import json
import os
import re
import sys

# Files that hold credentials. `.env.example` and `env.d.ts` are safe.
SECRET_NAME = re.compile(
    r"^(\.env(\..+)?|.+\.env|\.envrc|\.netrc|\.npmrc|id_(rsa|dsa|ecdsa|ed25519)|.+\.(pem|p12|pfx|key)"
    r"|.*service[-_]?account.*\.json|.*firebase-adminsdk.*\.json|application_default_credentials\.json)$",
    re.I,
)
SAFE_NAME = re.compile(r"^\.env\.(example|sample|template)$", re.I)

# The same files named inside a shell command. `process.env` and `import.meta.env` are code, not files.
SECRET_IN_COMMAND = re.compile(
    r"(?<!process)(?<!import\.meta)\.env(?![\w-])(?!\.(example|sample|template)\b)"
    r"|\.envrc\b|\.netrc\b|\bid_(rsa|dsa|ecdsa|ed25519)\b(?!\.pub)"
    r"|[\w*-]+\.(pem|p12|pfx)\b|service[-_]?account[\w*.-]*\.json|firebase-adminsdk|application_default_credentials",
    re.I,
)
# Shell globs that expand to .env: `.e*`, `.en?`, `.*`, `.[e]nv`
DOT_GLOB = re.compile(r"(^|[\s/'\"=])\.(e(n(v)?)?)?[*?\[{]", re.I)
# Commands that print resolved environment values
ENV_DUMP = re.compile(
    r"(^|[;&|(`]\s*|\b(sudo|exec|sh|bash|-c)\s+['\"]?)(printenv\b|env\s*($|[;&|)>'\"])|export\s+-p|declare\s+-x)"
    # `docker` as a command, not as part of a path such as table-tune-docker/
    r"|(?<![\w/-])docker\s[^;&|]*\s['\"]?(printenv\b|env\s*($|[;&|)>'\"]))"
    r"|(?<![\w/-])docker[\s-]+compose\b[^;&|]*\sconfig\b(?!\s+(--services|--quiet|-q|--images|--volumes)\b)"
    r"|(?<![\w/-])docker\s[^;&|]*\binspect\b(?![^;&|]*\s(--format|-f)\b)"
    r"|/proc/[^\s]*/environ",
    re.M,
)
# Options that keep .env files out of a search. They are dropped before the checks above.
EXCLUSION = re.compile(
    r"--exclude(-from)?[= ]['\"]?[^\s'\"]*\.env[^\s'\"]*['\"]?"
    r"|(-g|--glob|--iglob)[= ]?['\"]?![^\s'\"]*\.env[^\s'\"]*['\"]?"
    r"|(!|-not)\s+-i?name\s+['\"]?[^\s'\"]*\.env[^\s'\"]*['\"]?"
)
RECURSIVE_READ = re.compile(
    r"\b(grep|egrep|fgrep)\b[^;&|]*\s(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive|--dereference-recursive)\b"
    r"|\brg\b[^;&|]*\s(--hidden|--no-ignore|-\.|-u{1,3})(\s|$)"
    r"|\bfind\b[^;&|]*(-exec|-execdir|\|\s*xargs)\b|\bfind\b.*\|\s*xargs\b"
)

# Real credential values. Placeholders such as "AIza..." or "-----BEGIN PRIVATE KEY-----" alone do not match.
SECRET_VALUE = re.compile(
    r"PRIVATE KEY-----(\\n|\s)*[A-Za-z0-9+/]{40}|\bAIza[0-9A-Za-z_-]{35}|\bsk-(ant-|proj-)?[A-Za-z0-9_-]{32,}"
    r"|\bctx7sk-[A-Za-z0-9-]{16,}|\bgh[pousr]_[A-Za-z0-9]{36}|\bgithub_pat_[A-Za-z0-9_]{40,}"
    r"|\b1//[0-9A-Za-z_-]{40,}|\bAKIA[0-9A-Z]{16}\b"
)

HELP = (
    "Do not look for another way to read it. Variable names are in src/types/env.d.ts; "
    "if a value matters, ask the user to check it themselves."
)


def is_secret_file(path):
    for candidate in {path, os.path.realpath(path)}:
        name = os.path.basename(candidate.rstrip("/"))
        if SECRET_NAME.match(name) and not SAFE_NAME.match(name):
            return True
    return False


def holds_secret_file(directory, depth=3):
    """True if a recursive read of `directory` would reach a credential file."""
    base = os.path.abspath(directory).count(os.sep)
    for root, dirs, files in os.walk(directory):
        if any(is_secret_file(os.path.join(root, f)) for f in files):
            return True
        too_deep = os.path.abspath(root).count(os.sep) - base >= depth
        dirs[:] = [] if too_deep else [d for d in dirs if d not in ("node_modules", ".git", "dist")]
    return False


def recursive_read_hits_secret(command, cwd):
    # `cd` inside the command moves the starting point
    for target in re.findall(r"(?:^|[;&|]\s*)cd\s+['\"]?([^\s;&|'\"]+)", command):
        cwd = os.path.join(cwd, os.path.expanduser(target))
    words = [w.strip("'\"") for w in re.split(r"[\s;&|]+", command)]
    paths = [os.path.join(cwd, os.path.expanduser(w)) for w in words if w and not w.startswith("-")]
    folders = [p for p in paths if os.path.isdir(p) and p != cwd] or [cwd]
    if "." in words or "./" in words or "*" in words:
        folders.append(cwd)
    return any(holds_secret_file(f) for f in folders)


def strings_in(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, (dict, list)):
        for item in value.values() if isinstance(value, dict) else value:
            yield from strings_in(item)


def find_problem(tool, args, cwd):
    tool = tool.lower()
    if any(SECRET_VALUE.search(text) for text in strings_in(args)):
        return "the call contains a credential value; use a placeholder"

    command = args.get("command")
    if isinstance(command, str):
        stripped = EXCLUSION.sub(" ", command)
        if SECRET_IN_COMMAND.search(stripped) or DOT_GLOB.search(stripped):
            return "the command names a credential file (.env, private key or service account)"
        if ENV_DUMP.search(stripped):
            return "the command prints environment values"
        if stripped == command and RECURSIVE_READ.search(command) and recursive_read_hits_secret(command, cwd):
            return "a recursive read would reach a .env file; add --exclude='.env*' or search a subfolder such as src"

    for key in ("file_path", "filePath", "path", "notebook_path", "relative_path"):
        value = args.get(key)
        if isinstance(value, str) and is_secret_file(os.path.join(cwd, os.path.expanduser(value))):
            return "this is a credential file"
    for key in ("glob", "include", "pattern") if tool in ("grep", "glob") else ():
        value = args.get(key)
        if isinstance(value, str) and (key != "pattern" or tool == "glob") and not value.startswith("!"):
            if SECRET_IN_COMMAND.search(value) or DOT_GLOB.search(value):
                return "the search targets credential files"
    patched = re.findall(r"^\*\*\* (?:Add|Update|Delete) File: (.+)$", str(args.get("patchText") or ""), re.M)
    if any(is_secret_file(path.strip()) for path in patched):
        return "the patch changes a credential file"
    return None


def main():
    try:
        event = json.load(sys.stdin)
        problem = find_problem(
            str(event.get("tool_name") or ""), event.get("tool_input") or {}, event.get("cwd") or os.getcwd()
        )
    except Exception as error:  # fail closed, without echoing the input
        problem = f"the credential guard failed ({type(error).__name__})"
    if problem:
        print(f"Blocked: {problem}. {HELP}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
