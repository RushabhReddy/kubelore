import logging

from openai import OpenAI, OpenAIError

from kubelore.config import config

logger = logging.getLogger(__name__)

# Both offer the same kind of API as OpenAI. No OpenAI account is used.
groq = OpenAI(api_key=config.GROQ_API_KEY, base_url="https://api.groq.com/openai/v1", max_retries=0, timeout=40)
# Last in line, so it waits a little when its limit per minute is reached
gemini = OpenAI(api_key=config.GOOGLE_API_KEY, base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
                max_retries=5, timeout=60)


class NoAnswer(Exception):
    pass


def ask(model: str, messages: list[dict], result=None, max_tokens: int = 4000):
    """Asks a Groq model, or Gemini if Groq fails or its free limit is reached.

    Returns text, or an instance of `result` if one is given.
    """
    for client, name in ((groq, model), (gemini, config.FALLBACK_MODEL)):
        options = {"model": name, "messages": messages, "max_completion_tokens": max_tokens, "reasoning_effort": "low"}
        try:
            if result:
                reply = client.chat.completions.parse(**options, response_format=result).choices[0]
                answer = reply.message.parsed
            else:
                reply = client.chat.completions.create(**options).choices[0]
                answer = (reply.message.content or "").strip()
            if answer and reply.finish_reason != "length":
                return answer
            logger.warning("%s gave an empty or cut off answer", name)
        # ValueError: the reply didn't have the requested shape
        except (OpenAIError, ValueError) as error:
            logger.warning("%s failed: %s", name, type(error).__name__)
    raise NoAnswer
