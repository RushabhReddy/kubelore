import logging
import time

from openai import OpenAI, OpenAIError, RateLimitError

from kubelore.config import config

logger = logging.getLogger(__name__)

# Both offer the same kind of API as OpenAI. No OpenAI account is used.
groq = OpenAI(api_key=config.GROQ_API_KEY, base_url="https://api.groq.com/openai/v1", max_retries=0, timeout=40)
google = OpenAI(api_key=config.GOOGLE_API_KEY, base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
                max_retries=0, timeout=40)
# Seconds. Groq counts per minute, so its limit is often over in a moment.
LONGEST_WAIT = 8


class NoAnswer(Exception):
    pass


def complete(client: OpenAI, options: dict, result):
    def send():
        if result:
            return client.chat.completions.parse(**options, response_format=result)
        return client.chat.completions.create(**options)

    try:
        return send()
    except RateLimitError as error:
        # Hours, if the limit for today is reached
        wait = float(error.response.headers.get("retry-after", "inf"))
        if wait > LONGEST_WAIT:
            raise
        logger.info("Waiting %s seconds for %s", wait, options["model"])
        time.sleep(wait + 1)
        return send()


def ask(models: list[str], messages: list[dict], result=None, max_tokens: int = 4000, effort: str = "low"):
    """Asks the first model, and the next one if it fails or its free limit is reached.

    Returns text, or an instance of `result` if one is given.
    """
    for name in models:
        client = groq if "/" in name else google
        if name == models[-1]:
            client = client.with_options(max_retries=5, timeout=60)  # Nothing comes after it, so it tries for longer
        options = {"model": name, "messages": messages, "max_completion_tokens": max_tokens, "reasoning_effort": effort}
        try:
            reply = complete(client, options, result).choices[0]
            answer = reply.message.parsed if result else (reply.message.content or "").strip()
            if answer and reply.finish_reason != "length":
                return answer
            logger.warning("%s gave an empty or cut off answer", name)
        # ValueError: the reply didn't have the requested shape
        except (OpenAIError, ValueError) as error:
            logger.warning("%s failed: %s", name, type(error).__name__)
    raise NoAnswer
