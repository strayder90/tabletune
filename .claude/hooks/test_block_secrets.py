#!/usr/bin/env python3
"""Tests for block-secrets.py. Uses fake files and fake keys only."""
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

GUARD = pathlib.Path(__file__).with_name("block-secrets.py")
FAKE_KEY = "-----BEGIN " + "PRIVATE KEY-----\\n" + "A" * 64


class BlockSecretsTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.root = pathlib.Path(self._tmp.name)
        (self.root / "src").mkdir()
        (self.root / "src/a.ts").write_text("x")
        (self.root / ".env").write_text("FAKE=1")
        (self.root / "notes.txt").symlink_to(self.root / ".env")

    def run_guard(self, tool, **args):
        event = json.dumps({"tool_name": tool, "tool_input": args, "cwd": str(self.root)})
        return subprocess.run([sys.executable, str(GUARD)], input=event, capture_output=True, text=True)

    def test_blocks_commands(self):
        for command in [
            "cat .env", "sed 's/=.*/=x/' .env", "cat ./.env.local", "head webroot/tabletune/.env", "source .env && ls",
            "cat prod.env", "cat .e*", "cat .en?", "cat .*", "cat .[e]nv", "cp .env /tmp/x", "grep -r KEY .",
            "grep -rn KEY", "rg --hidden KEY", "rg -uu KEY", "find . -type f | xargs cat", "find . -exec cat {} +",
            "python3 -c \"print(open('.env').read())\"", "docker exec app cat /app/.env", "docker exec app env",
            "docker exec app printenv", "docker compose config", "docker inspect app", "env", "printenv", "env | sort",
            "cat /proc/1/environ", "cat service-account.json", "cat ~/.ssh/id_ed25519", "git show HEAD:.env",
            "cat server.pem", f"echo '{FAKE_KEY}' > x",
        ]:
            with self.subTest(command=command):
                self.assertEqual(self.run_guard("Bash", command=command).returncode, 2)

    def test_allows_commands(self):
        for command in [
            "npm run lint", "git status", "ls -la", "grep -rn KEY src", "grep -rn --exclude='.env*' KEY .",
            "rg KEY", "rg --hidden -g '!.env*' KEY", "grep -n 'process.env' vite.config.ts", "cat src/types/env.d.ts",
            "grep -rn 'import.meta.env' src", "cat .env.example", "cat .eslintrc", "ls .github", "docker ps",
            "docker compose config --services", "docker inspect -f '{{.State.Status}}' app", "NODE_ENV=test npm test",
            "cd /w/table-tune-docker/webroot && grep -n 'env' docs/a.md", "ls /w/table-tune-docker/inspect",
            "env NODE_ENV=test npm test","docker exec app npm run lint", "find . -name '*.ts'", "cat .gitignore",
        ]:
            with self.subTest(command=command):
                self.assertEqual(self.run_guard("Bash", command=command).returncode, 0)

    def test_file_tools(self):
        blocked = [
            ("Read", {"file_path": ".env"}), ("Read", {"file_path": str(self.root / ".env")}),
            ("Read", {"file_path": "notes.txt"}), ("read", {"filePath": ".env.production"}),
            ("Edit", {"file_path": ".env", "new_string": "x"}), ("Grep", {"pattern": "KEY", "path": ".env"}),
            ("Grep", {"pattern": "KEY", "glob": ".env*"}), ("Glob", {"pattern": "**/.env*"}),
            ("Read", {"file_path": "service-account.json"}), ("Write", {"file_path": "a.md", "content": FAKE_KEY}),
            ("Write", {"file_path": "a.md", "content": FAKE_KEY.replace("\\n", "\n")}),
            ("mcp__serena__read_file", {"relative_path": ".env"}),
            ("mcp__serena__execute_shell_command", {"command": "cat .env"}),
            ("apply_patch", {"patchText": "*** Begin Patch\n*** Update File: .env\n"}),
        ]
        allowed = [
            ("Read", {"file_path": "src/types/env.d.ts"}), ("Read", {"file_path": ".env.example"}),
            ("Grep", {"pattern": r"\.env", "path": "docs"}), ("Glob", {"pattern": "src/**/*.ts"}),
            ("Write", {"file_path": "a.md", "content": "Never open `.env`. Keys start with AIza..."}),
        ]
        for expected, cases in ((2, blocked), (0, allowed)):
            for tool, args in cases:
                with self.subTest(tool=tool, args=list(args.values())[0]):
                    self.assertEqual(self.run_guard(tool, **args).returncode, expected)

    def test_fails_closed_and_never_echoes(self):
        bad = subprocess.run([sys.executable, str(GUARD)], input="not json", capture_output=True, text=True)
        self.assertEqual(bad.returncode, 2)
        result = self.run_guard("Bash", command=f"echo '{FAKE_KEY}'")
        self.assertNotIn("AAAA", result.stderr + result.stdout)


if __name__ == "__main__":
    unittest.main()
