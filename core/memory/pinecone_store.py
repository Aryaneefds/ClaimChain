"""Pinecone vector store for semantic RAG (env-driven, optional dependency).

Env vars:
  PINECONE_API_KEY   — required to enable Pinecone; if unset, store reports
                       unavailable and callers fall back to TF-IDF.
  PINECONE_INDEX     — index name (default: jobops-facts)
  PINECONE_HOST      — index host URL (optional; SDK can resolve from name)
  PINECONE_NAMESPACE — namespace for facts (default: "facts")
  EMBED_MODEL        — embedding model (default: text-embedding-3-small)
  EMBED_API_BASE     — OpenAI-compatible base (default: https://api.openai.com/v1)
  OPENAI_API_KEY     — reused for embeddings when EMBED_API_KEY unset
  EMBED_API_KEY      — optional override for embeddings endpoint
  PINECONE_UPSERT_BATCH — batch size for upserts (default: 100)

Design: lazy `pinecone` import so the harness runs with zero new hard
dependencies. All network calls use stdlib (embeddings) + pinecone SDK
(vector ops). Every failure degrades gracefully to TF-IDF.
"""
import hashlib
import json
import os
import urllib.request

INDEX_DEFAULT = os.environ.get("PINECONE_INDEX", "jobops-facts")
NAMESPACE_DEFAULT = os.environ.get("PINECONE_NAMESPACE", "facts")
EMBED_MODEL = os.environ.get("EMBED_MODEL", "text-embedding-3-small")
EMBED_API_BASE = os.environ.get("EMBED_API_BASE", "https://api.openai.com/v1").rstrip("/")
UPSERT_BATCH = int(os.environ.get("PINECONE_UPSERT_BATCH", "100"))


def pinecone_configured():
    return bool(os.environ.get("PINECONE_API_KEY"))


def _embed_key():
    return os.environ.get("EMBED_API_KEY") or os.environ.get("OPENAI_API_KEY")


def embed_texts(texts):
    """Embed a list of texts via OpenAI-compatible embeddings endpoint.

    Returns list of float vectors. Raises RuntimeError if no key configured.
    """
    key = _embed_key()
    if not key:
        raise RuntimeError("no embedding API key (set OPENAI_API_KEY or EMBED_API_KEY)")
    body = json.dumps({"model": EMBED_MODEL, "input": texts}).encode()
    req = urllib.request.Request(
        f"{EMBED_API_BASE}/embeddings", data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.loads(r.read())
    return [row["embedding"] for row in data["data"]]


def chunk_id(text, i):
    h = hashlib.sha256(text.encode()).hexdigest()[:16]
    return f"fact-{i}-{h}"


class PineconeVectorStore:
    """Thin wrapper over a Pinecone index. `available()` is False when the
    API key is missing or the `pinecone` package is not installed."""

    def __init__(self, index_name=None, namespace=None, host=None):
        self.index_name = index_name or os.environ.get("PINECONE_INDEX", INDEX_DEFAULT)
        self.namespace = namespace or os.environ.get("PINECONE_NAMESPACE", NAMESPACE_DEFAULT)
        self.host = host or os.environ.get("PINECONE_HOST")
        self._index = None
        self._unavailable_reason = None
        if not pinecone_configured():
            self._unavailable_reason = "PINECONE_API_KEY not set"
        else:
            try:
                import pinecone  # noqa: F401
            except Exception as e:
                self._unavailable_reason = f"pinecone package not installed ({e})"

    def available(self):
        return self._unavailable_reason is None

    def unavailable_reason(self):
        return self._unavailable_reason

    def _connect(self):
        if self._index is not None:
            return self._index
        from pinecone import Pinecone
        kwargs = {"api_key": os.environ["PINECONE_API_KEY"]}
        if self.host:
            kwargs["host"] = self.host
        pc = Pinecone(**kwargs)
        self._index = pc.Index(self.index_name, host=self.host) if self.host else pc.Index(self.index_name)
        return self._index

    def upsert_chunks(self, chunks, metas=None):
        """Embed + upsert fact chunks. Returns number of vectors upserted."""
        if not self.available():
            raise RuntimeError(f"pinecone unavailable: {self._unavailable_reason}")
        index = self._connect()
        total = 0
        for start in range(0, len(chunks), UPSERT_BATCH):
            batch = chunks[start:start + UPSERT_BATCH]
            vectors = embed_texts(batch)
            items = []
            for j, (text, vec) in enumerate(zip(batch, vectors)):
                i = start + j
                meta = dict((metas[i] if metas and i < len(metas) else {}) or {})
                meta.setdefault("text", text[:4000])
                meta.setdefault("chunk_id", chunk_id(text, i))
                items.append({"id": chunk_id(text, i), "values": vec, "metadata": meta})
            index.upsert(vectors=items, namespace=self.namespace)
            total += len(items)
        return total

    def query(self, query_text, k=3):
        """Return [(score, text, meta)] for a query string."""
        if not self.available():
            raise RuntimeError(f"pinecone unavailable: {self._unavailable_reason}")
        index = self._connect()
        (qvec,) = embed_texts([query_text])
        res = index.query(vector=qvec, top_k=k, namespace=self.namespace,
                          include_metadata=True)
        out = []
        matches = res.get("matches", res.matches) if isinstance(res, dict) else res.matches
        for m in matches:
            if isinstance(m, dict):
                score, meta = m.get("score", 0.0), m.get("metadata", {}) or {}
            else:
                score, meta = getattr(m, "score", 0.0), dict(getattr(m, "metadata", {}) or {})
            out.append((float(score), meta.get("text", ""), meta))
        return [(s, t, m) for s, t, m in out if t]
