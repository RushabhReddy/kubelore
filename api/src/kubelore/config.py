from pydantic_settings import BaseSettings


class Config(BaseSettings):
    GROQ_API_KEY: str
    GOOGLE_API_KEY: str
    POSTGRES_URL: str

    # All are free, and each has its own limit. Names with a slash are Groq's, the others are Google's.
    # Per day, measured in January 2027: 20 for the first, 100 for each of Groq's, 500 for 3.5-flash-lite.
    ANSWER_MODELS: list[str] = ["gemini-3-flash-preview", "openai/gpt-oss-120b", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
    # Checks quizzes. Starts with another model than the one that writes them, because a model misses its own mistakes.
    CHECK_MODELS: list[str] = ["openai/gpt-oss-120b", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
    # For small steps: working out what someone wants, and small talk
    QUICK_MODELS: list[str] = ["openai/gpt-oss-20b", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]

    KUBERNETES_VERSION: str = "1.38.0"
    SCHEMAS_DIR: str = "/data/schemas"


config = Config()
