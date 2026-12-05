#!/usr/bin/env python3
"""JobOps harness entry point.

Usage:
  python3 run.py --prompt "Find 5 AI intern roles and draft application emails" [--send] [--max-retries 2]
  python3 run.py --chat [--send] [--max-retries 2]
Default is dry-run (no emails sent, apify stubbed). Pass --send for real actions.
"""
import argparse, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core.llmops import run_with_llmops


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompt", required=False, default=None)
    ap.add_argument("--chat", action="store_true", help="interactive chat + harness REPL")
    ap.add_argument("--send", action="store_true", help="real email sends / live apify")
    ap.add_argument("--max-retries", type=int, default=2)
    args = ap.parse_args()

    if args.chat:
        from chat import repl
        repl(dry_run=not args.send, max_retries=args.max_retries)
        return

    if not args.prompt:
        ap.error("--prompt is required unless --chat is used")

    out = run_with_llmops(args.prompt, dry_run=not args.send)
    print(json.dumps({
        "run_id": out["run_id"],
        "gate_passed": out["verdict"]["gate_passed"],
        "avg_score": out["verdict"]["avg_score"],
        "retried": out["retried"],
        "reply": out["result"].get("reply"),
        "trace": out["result"].get("trace"),
    }, indent=2))


if __name__ == "__main__":
    main()
