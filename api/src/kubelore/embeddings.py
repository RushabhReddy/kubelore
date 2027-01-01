from functools import lru_cache

from fastembed import TextEmbedding

# Runs on the CPU: no key, cost or limit. The data was prepared with the same model.
MODEL = "BAAI/bge-small-en-v1.5"


@lru_cache(maxsize=1)
def model():
    return TextEmbedding(MODEL)


def embed_question(text: str) -> list[float]:
    return next(iter(model().query_embed(text))).tolist()
