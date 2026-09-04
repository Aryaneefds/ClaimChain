#!/usr/bin/env python3
"""Chat + harness REPL: persistent conversation over the JobOps agent loop.

Each turn reuses the full harness pipeline:
  guardrails-in -> working memory (skills + Pinecone/TF-IDF RAG + SQLite
  episodic history) -> LLM+tools -> guardrails-out -> LLMOps eval/gate/retry.

Commands (type in chat):
  /help            show help            /dry | /send      toggle dry-run
  /retries N       set LLMOps retries   /stats            episodic + RAG status
  /history [N]     show last N turns    /reindex          push facts.md to Pinecone
  /quit, /exit     leave

Usage:
  python3 chat.py [--send] [--max-retries 2]
  python3 run.py --chat [...]   (same REPL via run.py flag)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from core.agent import run_agent
from core.llmops import evaluate, observe
from core.memory.working_memory import WorkingMemory

HELP = """Commands:
  /help          this help
  /dry | /send   dry-run (preview emails) vs real sends
  /retries N     LLMOps retry budget (default 2)
  /stats         episodic counts + RAG backend
  /history [N]   last N chat turns
  /reindex       upsert data/facts.md into Pinecone (needs keys)
  /quit, /exit   leave chat
Just type normally to talk to the JobOps agent.
"""


class ChatSession:
    """Stateful chat over the harness. Persistence is the shared SQLite
    episodic DB, so history survives restarts; RAG backend is hybrid
    Pinecone -> TF-IDF."""

    def __init__(self, dry_run=True, max_retries=2):
        self.dry_run = dry_run
        self.max_retries = max_retries
        self.wm = WorkingMemory()
        self.turn = 0

    @property
    def rag_backend(self):
        return getattr(self.wm.rag, "backend", "tfidf")

    def stats(self):
        return {"episodic": self.wm.epi.stats(),
                "rag_backend": self.rag_backend,
                "dry_run": self.dry_run,
                "max_retries": self.max_retries,
                "turn": self.turn}

    def ask(self, user_text):
        """One chat turn through agent loop + LLMOps gate. Returns dict."""
        self.turn += 1
        result = run_agent(user_text, dry_run=self.dry_run,
                           max_retries=self.max_retries)
        # Persist a clean chat-history copy (agent saves user_msg+agent_run;
        # assistant_msg keeps history() readable without trace metadata).
        try:
            if result.get("ok"):
                self.wm.epi.add("assistant_msg", result.get("reply", ""), role="assistant")
        except Exception:
            pass
        verdict = evaluate(user_text, result)
        observe(f"chat_t{self.turn}", user_text, result, verdict)
        retried = False
        if not verdict.get("gate_passed") and self.max_retries > 0:
            hints = verdict.get("fix_hints") or verdict.get("failure_reasons") or ["improve quality and grounding"]
            result = run_agent(user_text, dry_run=self.dry_run,
                               max_retries=self.max_retries, fix_hints=hints)
            try:
                if result.get("ok"):
                    self.wm.epi.add("assistant_msg", result.get("reply", ""), role="assistant")
            except Exception:
                pass
            verdict = evaluate(user_text, result)
            observe(f"chat_t{self.turn}_retry", user_text, result, verdict)
            retried = True
        return {"reply": result.get("reply"), "trace": result.get("trace"),
                "ok": result.get("ok"), "verdict": verdict, "retried": retried,
                "guardrail_issues": result.get("guardrail_issues", [])}

    def handle_command(self, line):
        parts = line.strip().split()
        cmd = parts[0].lower()
        if cmd == "/help":
            return HELP
        if cmd == "/dry":
            self.dry_run = True
            return "dry-run ON (emails previewed, job search stubbed)."
        if cmd == "/send":
            self.dry_run = False
            return "dry-run OFF — real sends enabled. Use with care."
        if cmd == "/retries" and len(parts) == 2 and parts[1].isdigit():
            self.max_retries = int(parts[1])
            return f"max_retries = {self.max_retries}"
        if cmd == "/stats":
            s = self.stats()
            return (f"turn={s['turn']} dry_run={s['dry_run']} retries={s['max_retries']}\n"
                    f"RAG backend: {s['rag_backend']}\nEpisodic: {s['episodic']}")
        if cmd == "/history":
            n = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 6
            turns = self.wm.epi.history(n=n)
            if not turns:
                return "(no history yet)"
            return "\n".join(f"{t['role']}: {t['content'][:300]}" for t in turns)
        if cmd == "/reindex":
            try:
                from scripts.reindex_pinecone import main as reindex_main
                return reindex_main()
            except Exception as e:
                return f"reindex failed: {e}"
        if cmd in ("/quit", "/exit"):
            return "__quit__"
        return None


def repl(dry_run=True, max_retries=2):
    sess = ChatSession(dry_run=dry_run, max_retries=max_retries)
    print(f"JobOps chat + harness | RAG: {sess.rag_backend} | "
          f"{'dry-run (safe)' if dry_run else 'LIVE sends'} | /help for commands")
    while True:
        try:
            line = input("\nyou> ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nbye.")
            break
        if not line:
            continue
        if line.startswith("/"):
            out = sess.handle_command(line)
            if out == "__quit__":
                print("bye.")
                break
            print(out if out is not None else f"unknown command: {line} (try /help)")
            continue
        res = sess.ask(line)
        v = res["verdict"]
        print(f"\nagent> {res['reply']}")
        print(f"[gate_passed={v.get('gate_passed')} avg={v.get('avg_score')} "
              f"retried={res['retried']} tools={len(res['trace'] or [])}]")
        if res.get("guardrail_issues"):
            print(f"[guardrails: {res['guardrail_issues']}]")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--send", action="store_true", help="real sends (default dry-run)")
    ap.add_argument("--max-retries", type=int, default=2)
    args = ap.parse_args()
    repl(dry_run=not args.send, max_retries=args.max_retries)
