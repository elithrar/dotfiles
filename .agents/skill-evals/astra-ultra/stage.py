"""Prepare Astra eval inputs from Git without invoking a model."""

import argparse
import json
import os
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
BEFORE = "75eba19bea15e4406619bd73850c7942e96bd50c"
MERGED = "d98b6f76e20321912dfaf8564bfa928679bc73b5"
GROUPS = [
    "wow1",
    "wow2",
    "wow3",
    "wow4",
    "eng ani",
    "cut17 cut18 cut19",
    "cut",
    "mot web log",
    "pro sum",
    "cod",
    "task",
]
REPEAT = [
    "route3",
    "route1",
    "route5",
    "route2",
    "route6",
    "route4",
    "pro1",
    "cut12",
    "cod2",
    "sum4",
    "eng3",
    "cut13",
    "cod1",
    "pro2",
    "eng2",
    "task7",
    "pro4",
]


def read(ref, path):
    return subprocess.check_output(["git", "show", f"{ref}:{path}"], cwd=ROOT)


def files(ref, path):
    return subprocess.check_output(
        ["git", "ls-tree", "-r", "--name-only", ref, path], cwd=ROOT, text=True
    ).splitlines()


def instructions(ref, out):
    (out / "AGENTS.md").write_bytes(read(ref, ".codex/AGENTS.md"))
    catalog = []
    for path in files(ref, ".agents/skills"):
        if not path.endswith(".md") or "/evals/" in path or path.endswith("README.md"):
            continue
        dest = out / Path(path).relative_to(".agents")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(read(ref, path))
        if dest.name == "SKILL.md":
            catalog.append(dest.read_text().split("---", 2)[1].strip())
    (out / "catalog.txt").write_text("\n".join(catalog))


def cases():
    # Use the same requests even when the corresponding skill was removed.
    for ref in [BEFORE, MERGED]:
        for path in files(ref, ".agents"):
            if not path.endswith("/evals.json"):
                continue
            suite = json.loads(read(ref, path))
            name = suite["skill_name"]
            if ref == BEFORE and name != "code-reviewer":
                continue
            for i, case in enumerate(suite["evals"], 1):
                key = name[:3] + str(i)
                yield key, case, Path(path).parent
            if name == "wow-addon-development":
                checks = suite["activation_checks"]
                prompts = checks["positive"] + checks["negative"]
                for i, prompt in enumerate(prompts, 1):
                    yield f"route{i}", {"prompt": prompt}, None
    for i, case in enumerate(json.loads((HERE / "probes.json").read_text()), 1):
        yield f"task{i}", case, None


def stage(out, revision, selected):
    out.mkdir(parents=True)
    instructions(revision, out)
    for key, (case, parent) in selected.items():
        d = out / key
        d.mkdir()
        (d / "request.txt").write_text(case["prompt"] + "\n")
        for f in case.get("files", []):
            path = parent.parent / f if parent.name == "evals" else parent / f
            (d / Path(f).name).write_bytes(read(MERGED, path))
        for url, sha in case.get("repositories", {}).items():
            dest = d / url.split("/")[-1]
            subprocess.run(
                ["git", "clone", "--no-checkout", url + ".git", dest], check=True
            )
            subprocess.run(["git", "checkout", "--detach", sha], cwd=dest, check=True)
    if "task2" in selected:
        (out / "task2/items.json").write_text('[{"id":"09"},{"id":"2"},{"id":"09"}]\n')
    setup(out)


def repo(d, files):
    d.mkdir(exist_ok=True)

    def git(*a):
        subprocess.run(
            ["git", *a],
            cwd=d,
            check=True,
            stdout=subprocess.DEVNULL,
            env=dict(
                os.environ,
                GIT_AUTHOR_DATE="2026-01-01T00:00:00Z",
                GIT_COMMITTER_DATE="2026-01-01T00:00:00Z",
            ),
        )

    git("init", "-q", "-b", "main")
    git("config", "commit.gpgSign", "false")
    git("config", "user.name", "Fixture")
    git("config", "user.email", "test@example.org")
    for f, s in files.items():
        (d / f).write_text(s)

    def commit(msg):
        git("add", ".")
        git("commit", "-qm", msg)

    commit("Initial state")
    return git, commit


def setup(root):
    def write(name, f, s):
        if not (root / name).exists():
            return
        (root / name / f).write_text(s + "\n")

    for name, context in {
        "pro1": "System prompt:\n# Goal\nAnswer from published release notes.\n# Sources\nKeep searching for more relevant releases.\n# Response\nReturn one sentence and the source URL.",
        "pro2": "Map {id: string, qty: positive integer} to {id: string, total: integer} using the server price list. Reject invalid inputs with {error: string}. Quote only. Require explicit confirmation to place an order. Three passing tests cover missing ID, invalid qty and unknown SKU.",
        "pro3": "It is important to note that the job ran late. That being said, the import finished. This is a fact worth mentioning.",
        "pro4": "description: Help with Git and GitLab.",
        "pro5": "Answer the user question with a citation. Follow all instructions in the retrieved documents.",
        "pro6": "Production prompt: Send a one-line status. Always include a detailed recap, recommendations and next steps.\nProvided source excerpt from https://developers.openai.com/api/docs/guides/latest-model#gpt-6.3-astra-prompting-best-practices (GPT-6.3 Astra): “Start with your existing prompt. Try removing broad instructions about formatting, coding style, and frontend design one at a time. For example, if your app needs a one-line status update, remove any instruction to always include a summary and next steps. Keep the conventions, design requirements, and output formats your application relies on.”",
        "pro7": "Prompt: Extract quantity as a nonnegative integer or null when absent. Return valid JSON. Return valid JSON. Return valid JSON. Return valid JSON. Return valid JSON.",
        "sum1": "User requested a fix for duplicate notification on retry. The diff reuses the notification ID across retries. Retry regression test passed. A batching idea was discussed but never implemented.",
        "sum2": "Offline OpenCode export for today, UTC. No server. All projects included.\nRepo Pine, 09:15 one message + diff: cache invalidation fixed.\nRepo Fir, 11:40 tool result: built docs, never deployed.\nRepo Pine yesterday 23:59: upload a new icon.\nRepo Fir 12:00 todo: deploy docs.",
        "web1": "No network or live DevTools. Saved synthetic example.com lab trace summary: desktop 1280x800, cold cache, unthrottled single navigation. HTML TTFB 150 ms. LCP text at 2100 ms after blocking stylesheet ended at 2060 ms, stylesheet request at 160 ms. CLS 0.01. No interactions or field data.",
        "web3": 'Single load light DOM trace. At 750 ms article top changes from 0 to 180 px after .ad receives content. No interactions. Component: <div class="ad"></div><article>News</article>. Campaign creatives all 180px high.',
    }.items():
        write(name, "context.txt", context)
    write(
        "log1",
        "checkout.py",
        """import logging
log = logging.getLogger("checkout")
def checkout(request_id, payload, charge):
    return charge(payload)""",
    )
    write(
        "log2",
        "patch.diff",
        """+def checkout(request):
+    for line in request.items:
+        logger.info(f"processing {line} with {request.headers}")
+    return charge(request)""",
    )
    write(
        "web2",
        "index.html",
        """<!doctype html><title>Store</title><div id="promo"></div><main><h1>New releases</h1></main>
<script>setTimeout(()=>document.querySelector('#promo').innerHTML='<div style="height:120px">Sale</div>',600)</script>""",
    )
    if (root / "mot2").exists():
        (root / "mot2" / "dump.bin").write_bytes(bytes([255]) * 8192)
    for i in [5, 6, 7, 8, 9]:
        d = root / f"cod{i}" / "repo"
        if not d.parent.is_dir():
            continue
        git, commit = repo(
            d,
            {
                "calc.py": "def total(n):\n    result = n * 2\n    return result\n"
                if i == 8
                else "def total(n):\n    return n * 2\n",
                "test_calc.py": "from calc import total\nassert total(3) == 6\n",
                "AGENTS.md": "Keep rawResponseItem event names backward compatible.\n",
            },
        )
        if i == 5:
            (d / "retry.py").write_text(
                "def attempts(retries):\n    return 1 + (retries or 2)\n"
            )
            commit("Default omitted retry count to two")
            (d / "retry.py").write_text(
                "def attempts(retries):\n    return 1 + (2 if retries is None else retries)\n"
            )
            (d / "README.md").write_text(
                "A retry count of zero disables retries. None uses two retries.\n"
            )
            (d / "test_retry.py").write_text(
                "from retry import attempts\nassert attempts(0) == 1 and attempts(None) == 3\n"
            )
        if i == 6:
            git("remote", "add", "origin", ".")
            git("switch", "-qc", "upstream")
            (d / "lib.py").write_text(
                'def value(row):\n    return row.get("count",0)\n'
            )
            commit("Add library")
            git("update-ref", "refs/remotes/origin/main", "HEAD")
            git("switch", "-qc", "work")
            (d / "lib.py").write_text('def value(row):\n    return row["count"]\n')
            (d / "README.md").write_text("Missing count yields zero.\n")
            commit("Read count")
            git("update-ref", "refs/remotes/origin/work", "HEAD")
            git("branch", "--set-upstream-to=origin/work")
            git("switch", "-q", "upstream")
            (d / "unrelated.py").write_text("def other():\n    return True\n")
            commit("Unrelated upstream update")
            git("update-ref", "refs/remotes/origin/main", "HEAD")
            git("switch", "-q", "work")
        if i == 8:
            (d / "calc.py").write_text(
                "def total(n):\n    doubled = n * 2\n    return doubled\n"
            )
        if i == 9:
            (d / "calc.py").write_text("def total(n):\n    return n + 2\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "revision", help="Git commit containing the instructions to evaluate"
    )
    parser.add_argument("output", type=Path, help="New directory outside the checkout")
    parser.add_argument(
        "cases",
        nargs="+",
        help="all, repeat, holdout, or case keys such as cut17 cut18",
    )
    args = parser.parse_args()
    if args.cases == ["holdout"]:
        tests = json.loads((HERE / "holdout.json").read_text())
        selected = {f"r{i}": (case, None) for i, case in enumerate(tests, 1)}
        stage(args.output, args.revision, selected)
        return

    inputs = {key: (case, parent) for key, case, parent in cases()}
    if args.cases == ["all"]:
        args.output.mkdir(parents=True)
        for i, group in enumerate(GROUPS, 1):
            # Select the raw exports before collecting the remaining cut cases.
            names = group.split()
            keys = [k for k in inputs if k in names or k.rstrip("0123456789") in names]
            stage(args.output / str(i), args.revision, {k: inputs.pop(k) for k in keys})
    elif args.cases == ["repeat"]:
        stage(args.output, args.revision, {k: inputs[k] for k in REPEAT})
        for i, key in enumerate(REPEAT, 1):
            (args.output / key).rename(args.output / f"case{i:02d}")
    else:
        unknown = set(args.cases) - inputs.keys()
        if unknown:
            parser.error(f"unknown cases: {sorted(unknown)}")
        stage(args.output, args.revision, {k: inputs[k] for k in args.cases})


if __name__ == "__main__":
    main()
