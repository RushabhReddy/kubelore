#!/usr/bin/env bash
# Downloads the three sources at fixed versions and prepares them for searching.
# Takes about an hour on a laptop's processor. The result goes into data/index, which the image copies.
set -euo pipefail
cd "$(dirname "$0")"

DOCS=03dcb4c7f68cab1b93975112bda7988260b24253
STACKOVERFLOW=89f86631363782005234f74f101c93366337dbdc
FAILURES=1fbcaafc3ceebd427685634a92286ec2f16621f6
HF=https://huggingface.co/datasets

mkdir -p downloads
if [[ $(git -C downloads/website rev-parse HEAD 2>/dev/null) != "$DOCS" ]]; then
  git init -q downloads/website
  git -C downloads/website sparse-checkout set content/en/docs content/en/examples
  git -C downloads/website fetch -q --depth 1 --filter=blob:none https://github.com/kubernetes/website "$DOCS"
  git -C downloads/website checkout -q FETCH_HEAD
fi
curl -sSfL -o downloads/so.parquet "$HF/mcipriano/stackoverflow-kubernetes-questions/resolve/$STACKOVERFLOW/data/kubernetes_dump.parquet"
curl -sSfL -o downloads/train.jsonl "$HF/Sandeshparjanya/k8s-pod-failure-rca/resolve/$FAILURES/data/train.jsonl"

# The number at the end goes up when the scripts change what gets in, so databases load it again
uv run --group build python build.py downloads index "k8s-${DOCS:0:8}-so-${STACKOVERFLOW:0:8}-rca-${FAILURES:0:8}-2"
