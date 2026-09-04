"""Semantic RAG memory: Pinecone vector search first, TF-IDF fallback (no external deps).

- `SemanticRAG` — original TF-IDF store over facts file (kept as offline fallback).
- `HybridRAG` — tries Pinecone when configured, else TF-IDF. This is what
  WorkingMemory uses, so Pinecone is additive, never breaking offline runs.
"""
import math, os, re

FACTS_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "data", "facts.md")


def load_chunks(path=FACTS_PATH):
    """Split facts file into paragraph chunks with headers."""
    if not os.path.exists(path):
        return []
    text = open(path).read()
    chunks = []
    for block in re.split(r"\n\s*\n", text):
        b = block.strip()
        if b:
            chunks.append(b)
    return chunks


class SemanticRAG:
    def __init__(self, path=FACTS_PATH):
        self.chunks = [c for c in load_chunks(path) if not c.startswith("#!")]
        self._index()

    def _index(self):
        toks = [[w.lower() for w in re.findall(r"\w+", c)] for c in self.chunks]
        self.df = {}
        for ts in toks:
            for w in set(ts):
                self.df[w] = self.df.get(w, 0) + 1
        N = max(len(self.chunks), 1)
        self.idf = {w: math.log((N + 1) / (df + 1)) + 1 for w, df in self.df.items()}
        self.tfidf = [self._vec(ts) for ts in toks]

    def _vec(self, tokens):
        v = {}
        for w in tokens:
            v[w] = v.get(w, 0) + 1
        return {w: c * self.idf.get(w, 1) for w, c in v.items()}

    def search(self, query, k=3):
        q = self._vec([w.lower() for w in re.findall(r"\w+", query)])
        scores = []
        for i, doc in enumerate(self.tfidf):
            s = sum(q[w] * doc.get(w, 0) for w in q)
            norm = math.sqrt(sum(x * x for x in doc.values())) or 1
            scores.append((s / norm, i))
        scores.sort(reverse=True)
        return [(score, self.chunks[i]) for score, i in scores[:k] if score > 0]


class HybridRAG:
    """Pinecone-first RAG with TF-IDF fallback.

    - Pinecone enabled only when PINECONE_API_KEY is set AND the `pinecone`
      package is installed AND an embedding key exists; any failure at query
      time falls back to local TF-IDF so chat/harness never break offline.
    - `backend` reports "pinecone" or "tfidf (fallback: <reason>)".
    """

    def __init__(self, path=FACTS_PATH):
        self.local = SemanticRAG(path=path)
        self.backend = "tfidf"
        self.pinecone = None
        self._fallback_reason = "pinecone not configured"
        try:
            try:
                from .pinecone_store import PineconeVectorStore
            except ImportError:  # `python core/memory/rag.py` direct-run support
                from pinecone_store import PineconeVectorStore  # type: ignore
            store = PineconeVectorStore()
            if store.available():
                self.pinecone = store
                self.backend = "pinecone"
            else:
                self._fallback_reason = store.unavailable_reason()
                self.backend = f"tfidf (fallback: {self._fallback_reason})"
        except Exception as e:
            self._fallback_reason = str(e)[:120]
            self.backend = f"tfidf (fallback: {self._fallback_reason})"

    def search(self, query, k=3):
        if self.pinecone is not None:
            try:
                hits = self.pinecone.query(query, k=k)
                if hits:
                    return [(s, t) for s, t, _ in hits]
            except Exception as e:
                self.backend = f"tfidf (fallback: pinecone query failed: {e}"[:160] + ")"
        return self.local.search(query, k=k)


def get_rag(path=FACTS_PATH):
    return HybridRAG(path=path)


if __name__ == "__main__":
    rag = get_rag()
    print(f"backend={rag.backend}")
    print(rag.search("python experience"))
