from pydantic_settings import BaseSettings


class Config(BaseSettings):
    GROQ_API_KEY: str
    GOOGLE_API_KEY: str
    POSTGRES_URL: str

    # Separate Groq models, because each has its own free limit
    ANSWER_MODEL: str = "openai/gpt-oss-120b"
    PLAN_MODEL: str = "openai/gpt-oss-20b"
    FALLBACK_MODEL: str = "gemini-3.5-flash-lite"

    KUBERNETES_VERSION: str = "1.38.0"
    SCHEMAS_DIR: str = "/data/schemas"


config = Config()
