from pydantic_settings import BaseSettings


class Config(BaseSettings):
    GROQ_API_KEY: str
    GOOGLE_API_KEY: str
    POSTGRES_URL: str

    # All are free, and each has its own limit. Names with a slash are Groq's, the others are Google's.
    ANSWER_MODELS: list[str] = ["gemini-3-flash-preview", "openai/gpt-oss-120b", "gemini-3.5-flash-lite"]
    # For small steps: working out what someone wants, and small talk
    QUICK_MODELS: list[str] = ["openai/gpt-oss-20b", "gemini-3.5-flash-lite"]

    KUBERNETES_VERSION: str = "1.38.0"
    SCHEMAS_DIR: str = "/data/schemas"


config = Config()
