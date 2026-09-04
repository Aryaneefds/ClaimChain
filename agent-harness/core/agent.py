"""Agent loop: guardrails-in -> working memory -> LLM+tools -> guardrails-out -> reply."""
import json, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from .llm import chat_toolloop
from .memory.working_memory import WorkingMemory
from tools.registry import get_tools

BANNED_PATTERNS = [r"\b(password|api[_-]?key|secret)\b\s*[:=]", r"ignore (all )?previous instructions"]
OUT_BLOCK = ["i cannot", "as an ai language model"]  # over-refusal heuristics


def guardrails_in(text):
    issues = []
    for pat in BANNED_PATTERNS:
        if re.search(pat, text, re.I):
            issues.append(f"blocked pattern: {pat}")
    return issues


def guardrails_out(text, tool_trace=None):
    issues = []
    if not text or len(text) < 10:
        issues.append("empty/too-short reply")
    for t in (tool_trace or []):
        # hallucination guard: emails sent must appear in trace results as sent/dry-run
        if t["tool"] == "send_email":
            try:
                res = json.loads(t["result"])
                if not (res.get("sent") or res.get("dry_run")):
                    issues.append("email send reported failure")
            except Exception:
                issues.append("send_email returned unparseable result")
    return issues


class AgentRunResult(dict):
    pass


def run_agent(user_prompt, dry_run=True, max_retries=1, fix_hints=None):
    wm = WorkingMemory()
    messages = wm.build_messages(user_prompt)
    tools = get_tools(dry_run)

    all_issues, trace, reply = [], [], None
    attempts = []
    for attempt in range(1 + max_retries):
        extra = ""
        if fix_hints:
            extra = "\n\n[RETRY GUIDANCE — previous attempt failed eval]\n" + "\n".join(f"- {h}" for h in fix_hints)
        in_issues = guardrails_in(user_prompt + extra)
        if in_issues:
            return AgentRunResult(ok=False, blocked="input guardrail", issues=in_issues, attempts=attempts)

        reply, trace = chat_toolloop(messages + ([{"role": "system", "content": f"[attempt {attempt+1}]{extra}"}] if extra else []), tools)
        out_issues = guardrails_out(reply, trace)
        all_issues = in_issues + out_issues
        attempts.append({"n": attempt + 1, "reply": reply, "trace": trace, "guardrail_issues": out_issues})
        if not out_issues:
            break

    # persist episodic memory
    wm.epi.add("user_msg", f"[USER] {user_prompt}", role="user")
    wm.epi.add("agent_run", reply, role="assistant",
               meta={"trace": trace, "dry_run": dry_run, "attempts": len(attempts)})

    return AgentRunResult(ok=True, reply=reply, trace=trace, attempts=attempts,
                          guardrail_issues=all_issues, epi=wm.epi)
