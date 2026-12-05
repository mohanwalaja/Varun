#!/usr/bin/env python3
"""Print compiler errors from the latest failed Gradle build log.

GitHub Actions' log endpoint is blocked on some networks, so the workflow
uploads `gradle-assemble.log` / `gradle-test.log` as the `gradle-logs`
artifact instead. This helper downloads it with `gh` and prints the useful
lines. Usage:  python3 tools/dump_ci_log.py [run-id]
"""
import glob
import os
import re
import subprocess
import sys
import tempfile
import zipfile

REPO = "mohanwalaja/Varun"


def gh(*args: str) -> str:
    return subprocess.run(
        ["gh", *args], capture_output=True, text=True, check=False
    ).stdout


def main() -> int:
    run_id = sys.argv[1] if len(sys.argv) > 1 else gh(
        "run", "list", "--repo", REPO, "--limit", "1", "--json", "databaseId",
        "--jq", ".[0].databaseId",
    ).strip()
    if not run_id:
        print("could not determine run id", file=sys.stderr)
        return 1
    print(f"run {run_id}")
    tmp = tempfile.mkdtemp()
    gh("run", "download", run_id, "--repo", REPO, "-n", "gradle-logs", "-D", tmp)
    files = glob.glob(os.path.join(tmp, "**", "*.log"), recursive=True)
    if not files:
        print("no logs found; artifacts present:", os.listdir(tmp))
        return 1
    pattern = re.compile(
        r"^e: |^w: .*error|error:|Unresolved reference|FAILED|Execution failed|"
        r"What went wrong|Caused by:|Could not (find|resolve)"
    )
    seen = set()
    for path in files:
        print(f"\n===== {os.path.basename(path)} =====")
        with open(path, encoding="utf-8", errors="replace") as handle:
            lines = handle.readlines()
        for number, line in enumerate(lines):
            if pattern.search(line):
                key = line.strip()
                if key in seen:
                    continue
                seen.add(key)
                print(f"{number + 1:6d}: {line.rstrip()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
