"""Makes a tiny data folder, so the pipeline can start the whole app without an hour of preparation.

The vectors are random: search works, but what it finds means nothing.
Usage: python tests/sample.py <output folder>
"""

import json
import sys
from pathlib import Path

import numpy as np

TEXTS = [(source, f"{source} example {i}", "", "", "https://kubernetes.io/docs/", "A Pod runs one or more containers.")
         for source in ("docs", "stackoverflow", "failure") for i in range(10)]

target = Path(sys.argv[1])
if target.exists():
    raise SystemExit(f"{target} is already there, and this would replace it")
target.mkdir(parents=True)
vectors = np.random.default_rng(1).normal(size=(len(TEXTS), 384))
np.save(target / "vectors.npy", (vectors / np.linalg.norm(vectors, axis=1, keepdims=True)).astype(np.float16))
(target / "passages.json").write_text(json.dumps(
    {"version": "sample", "model": "BAAI/bge-small-en-v1.5", "passages": TEXTS}))
