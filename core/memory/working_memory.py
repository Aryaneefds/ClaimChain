"""Working memory: assembles the full prompt context for each agent run.

Order:
  1. system prompt (role + guardrail rules)
  2. procedural memory  — skills/*.md, always injected
  3. semantic RAG       — top-k fact chunks relevant to the user prompt
  4. episodic (SQL)     — recent chat history + recent past runs/events (recency)
"""
import os
from .skills import load_skills
from .rag import get_rag
from .episodic import Episodic

SYSTEM_PROMPT_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "prompts", "system.txt")


class WorkingMemory:
    def __init__(self):
        self.rag = get_rag()
        self.epi = Episodic()

    def build_messages(self, user_prompt, rag_k=3, history_n=8, episodes_n=4):
        system = open(SYSTEM_PROMPT_PATH).read() if os.path.exists(SYSTEM_PROMPT_PATH) else "You are JobOps agent."

        # Procedural memory (skills)
        parts = [f"## Skills (procedural memory)\n"]
        for s in load_skills():
            parts.append(f"### Skill: {s['name']}\n{s['content']}\n")

        # Semantic RAG
        hits = self.rag.search(user_prompt, k=rag_k)
        if hits:
            parts.append("## Relevant facts (semantic memory)\n" + "\n---\n".join(c for _, c in hits) + "\n")

        # Episodic: recency via SQL
        past = self.epi.recent(kinds=("agent_run",), limit=episodes_n)
        if past:
            lines = "\n".join(f"- [{t['kind']}] {t['content'][:300]}" for t in past)
            parts.append(f"## Recent past events (episodic)\n{lines}\n")

        messages = [{"role": "system", "content": system + "\n\n" + "\n".join(parts)}]
        messages += self.epi.history(n=history_n)
        messages += [{"role": "user", "content": user_prompt}]
        return messages
