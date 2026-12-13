# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""accesslog.py のテスト。

    uv run site/tools/test_accesslog.py
"""

import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import accesslog  # noqa: E402

# wrangler d1 execute --json が認証に失敗したときの出力（エラーは標準出力に JSON で出て、標準エラーは空）
AUTH_ERROR_STDOUT = """
{
  "error": {
    "text": "A request to the Cloudflare API (/accounts/x/d1/database/y/query) failed.",
    "notes": [{"text": "Authentication error [code: 10000]"}],
    "kind": "error",
    "name": "APIError",
    "code": 10000
  }
}
"""


def completed(returncode: int, stdout: str = "", stderr: str = ""):
    return subprocess.CompletedProcess(args=[], returncode=returncode, stdout=stdout, stderr=stderr)


class FetchErrorTest(unittest.TestCase):
    def fetch_error(self, result) -> str:
        with mock.patch.object(accesslog.subprocess, "run", return_value=result):
            with self.assertRaises(RuntimeError) as cm:
                accesslog.fetch()
        return str(cm.exception)

    def test_json_error_on_stdout_is_reported(self):
        msg = self.fetch_error(completed(1, stdout=AUTH_ERROR_STDOUT))
        self.assertIn("A request to the Cloudflare API", msg)
        self.assertIn("Authentication error [code: 10000]", msg)

    def test_auth_error_suggests_login(self):
        msg = self.fetch_error(completed(1, stdout=AUTH_ERROR_STDOUT))
        self.assertIn("npx wrangler login", msg)

    def test_plain_text_error_is_reported(self):
        msg = self.fetch_error(completed(1, stdout="", stderr="npm error could not determine executable to run"))
        self.assertIn("could not determine executable", msg)


if __name__ == "__main__":
    unittest.main()
