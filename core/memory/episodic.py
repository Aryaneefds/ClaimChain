"""Episodic memory: SQLite store for events, past runs, and chat history (recency via SQL)."""
import json, os, sqlite3, time

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "data", "jobs.db")
SCHEMA = """
CREATE TABLE IF NOT EXISTS episodes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts REAL NOT NULL,
  kind TEXT NOT NULL,          -- 'user_msg' | 'agent_run' | 'tool_event' | 'eval'
  role TEXT,
  content TEXT NOT NULL,
  meta TEXT                    -- JSON blob
);
CREATE INDEX IF NOT EXISTS idx_ep_ts ON episodes(ts);
CREATE INDEX IF NOT EXISTS idx_ep_kind ON episodes(kind);
"""


class Episodic:
    def __init__(self, db_path=DB_PATH):
        os.makedirs(os.path.dirname(db_path), exist_ok=True)
        self.conn = sqlite3.connect(db_path)
        self.conn.executescript(SCHEMA)

    def add(self, kind, content, role=None, meta=None):
        cur = self.conn.execute(
            "INSERT INTO episodes (ts, kind, role, content, meta) VALUES (?,?,?,?,?)",
            (time.time(), kind, role, content, json.dumps(meta or {})))
        self.conn.commit()
        return cur.lastrowid

    def recent(self, kinds=("agent_run",), limit=5):
        """Recency retrieval — SQL ORDER BY ts DESC LIMIT n."""
        q = ",".join("?" * len(kinds))
        rows = self.conn.execute(
            f"SELECT ts, kind, role, content, meta FROM episodes WHERE kind IN ({q}) "
            "ORDER BY ts DESC LIMIT ?", (*kinds, limit)).fetchall()
        return [{"ts": r[0], "kind": r[1], "role": r[2], "content": r[3],
                 "meta": json.loads(r[4] or "{}")} for r in rows]

    def history(self, n=10):
        """Recent chat turns in chronological order for the context window.

        Includes user_msg / assistant_msg plus agent_run rows (mapped to
        assistant) so single-shot `run_agent` turns persist into chat.
        """
        rows = self.conn.execute(
            "SELECT kind, role, content FROM episodes "
            "WHERE kind IN ('user_msg','assistant_msg','agent_run') "
            "ORDER BY id DESC LIMIT ?", (n,)).fetchall()
        out = []
        for kind, role, content in reversed(rows):
            if kind == "agent_run":
                out.append({"role": "assistant", "content": content})
            else:
                out.append({"role": role or ("user" if content.startswith("[USER]") else "assistant"),
                            "content": content})
        return out

    def stats(self):
        rows = self.conn.execute("SELECT kind, COUNT(*) FROM episodes GROUP BY kind").fetchall()
        return dict(rows)


if __name__ == "__main__":
    e = Episodic()
    print(e.stats())
