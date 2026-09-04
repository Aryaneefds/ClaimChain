"""LLM client — OpenAI-compatible chat completions."""
import json, os, urllib.request

API_BASE = os.environ.get("OPENAI_API_BASE", "https://api.openai.com/v1")
MODEL = os.environ.get("JOBOPS_MODEL", "gpt-4o-mini")


def chat(messages, temperature=0.3):
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        # Offline stub so the harness runs end-to-end without a key.
        return _offline_reply(messages)
    body = json.dumps({"model": MODEL, "messages": messages, "temperature": temperature}).encode()
    req = urllib.request.Request(
        f"{API_BASE}/chat/completions", data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())["choices"][0]["message"]["content"]


def chat_toolloop(messages, tools, max_iters=6):
    if not os.environ.get("OPENAI_API_KEY"):
        return _offline_reply(messages), []
    """Chat with tool support. `tools` is list of {name, description, parameters, fn}.
    Returns (final_text, trace:list)."""
    api_tools = [{"type": "function", "function": {k: t[k] for k in ("name", "description", "parameters")}} for t in tools]
    by_name = {t["name"]: t for t in tools}
    trace, msgs = [], list(messages)
    for _ in range(max_iters):
        resp = None
        try:
            resp = _chat_raw(msgs, tools=api_tools)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):  # no valid key -> offline stub keeps pipeline testable
                return _offline_reply(messages), []
            raise
        msg = resp["choices"][0]["message"]
        msgs.append(msg)
        calls = msg.get("tool_calls") or []
        if not calls:
            return msg.get("content", ""), trace
        for c in calls:
            name = c["function"]["name"]
            try:
                args = json.loads(c["function"]["arguments"] or "{}")
                out = by_name[name]["fn"](**args)
            except Exception as e:
                out = f"ERROR: {e}"
            trace.append({"tool": name, "args": args, "result": str(out)[:500]})
            msgs.append({"role": "tool", "tool_call_id": c["id"], "content": str(out)[:4000]})
    return "[max iterations reached]", trace


def _chat_raw(messages, tools=None):
    key = os.environ.get("OPENAI_API_KEY")
    payload = {"model": MODEL, "messages": messages, "temperature": 0.3}
    if tools:
        payload["tools"] = tools
    req = urllib.request.Request(
        f"{API_BASE}/chat/completions", data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


def _offline_reply(messages):
    """Deterministic stub: echoes intent so eval/diagnose pipeline is testable without API."""
    last = messages[-1]["content"] if isinstance(messages[-1]["content"], str) else ""
    return json.dumps({
        "reply": f"[offline-stub] Processed: {last[:200]}",
        "tool_plan": [],
    })
