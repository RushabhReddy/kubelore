"""Prepares everything that Kubelore can search. Slow, so it runs once and the result is kept in an image.

Usage: python build.py <folder with the downloads> <output folder> <version>
"""

import json
import sys
from pathlib import Path

import numpy as np
from fastembed import TextEmbedding

import docs
import failures
import stackoverflow

MODEL = "BAAI/bge-small-en-v1.5"  # The API must use the same one
LEAST = {"docs": 5000, "stackoverflow": 20000, "failure": 200}


def main(downloads: str, out: str, version: str, *options: str):
    folder = Path(downloads)
    passages = docs.read(folder / "website") + stackoverflow.read(folder / "so.parquet") + failures.read(
        folder / "train.jsonl")
    for source, least in LEAST.items():
        count = sum(p["source"] == source for p in passages)
        print(f"{source}: {count}", flush=True)
        if count < least:
            raise SystemExit(f"Too few from {source}. Has its format changed?")

    # Texts of similar length together are much quicker
    order = sorted(range(len(passages)), key=lambda i: len(passages[i]["lookup"]))
    gpu = {"providers": ["CUDAExecutionProvider"]} if "--gpu" in options else {}
    model = TextEmbedding(MODEL, **gpu)
    vectors = np.zeros((len(passages), 384), dtype=np.float32)
    texts = (passages[i]["lookup"] for i in order)
    for done, (i, vector) in enumerate(zip(order, model.embed(texts, batch_size=32), strict=True), 1):
        vectors[i] = vector
        if done % 5000 == 0:
            print(f"{done} of {len(passages)}", flush=True)

    target = Path(out)
    target.mkdir(parents=True, exist_ok=True)
    np.save(target / "vectors.npy", vectors.astype(np.float16))
    columns = ("source", "title", "heading", "author", "url", "content")
    (target / "passages.json").write_text(json.dumps({
        "version": version, "model": MODEL, "passages": [[p[c] for c in columns] for p in passages]}))
    print("saved")


if __name__ == "__main__":
    main(*sys.argv[1:])
