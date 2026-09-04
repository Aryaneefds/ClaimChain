"""Sync data/facts.md chunks into Pinecone (run on demand, not on every chat).

Usage:
  python3 scripts/reindex_pinecone.py [--index NAME] [--namespace NS]

Needs: PINECONE_API_KEY + embedding key (OPENAI_API_KEY) + `pip install pinecone`.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from core.memory.rag import load_chunks  # noqa: E402
from core.memory.pinecone_store import PineconeVectorStore  # noqa: E402


def main(index=None, namespace=None):
    chunks = [c for c in load_chunks() if not c.startswith("#!")]
    if not chunks:
        msg = "nothing to index (data/facts.md empty/missing)"
        print(msg)
        return msg
    store = PineconeVectorStore(index_name=index, namespace=namespace)
    if not store.available():
        msg = f"pinecone unavailable: {store.unavailable_reason()}"
        print(msg)
        return msg
    n = store.upsert_chunks(chunks)
    msg = f"upserted {n} chunks -> index={store.index_name} namespace={store.namespace}"
    print(msg)
    return msg


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--index", default=None)
    ap.add_argument("--namespace", default=None)
    args = ap.parse_args()
    main(args.index, args.namespace)
