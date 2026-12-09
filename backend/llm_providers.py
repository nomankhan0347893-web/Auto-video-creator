"""
llm_providers.py
----------------
LAYER 1 of the 4-layer architecture: LLM provider logic.

The PDF says "use a language model... Free models available through Hugging
Face can be used, or an API from a provider such as OpenAI or Groq." Per your
requirement, OpenAI is excluded. This file wires up Mistral as the primary
model and keeps Groq / Gemini as swappable backups, the same multi-provider
pattern you used in CareerBridge and BuzzReach.

Every provider below is exposed through LangChain's chat model interface,
so chains.py never needs to know which company is behind the model - it just
calls .invoke() on whatever object this file hands it.
"""

import os
from dotenv import load_dotenv

load_dotenv()

DEFAULT_PROVIDER = os.getenv("DEFAULT_LLM_PROVIDER", "mistral")


def get_mistral_model(temperature: float = 0.7):
    """
    Mistral via LangChain's official integration.
    Docs: https://python.langchain.com/docs/integrations/chat/mistralai/
    Free API key: https://console.mistral.ai/
    """
    from langchain_mistralai import ChatMistralAI

    return ChatMistralAI(
        model="mistral-small-latest",   # good balance of quality/speed for a script-writing task
        temperature=temperature,
        api_key=os.getenv("MISTRAL_API_KEY"),
    )


def get_groq_model(temperature: float = 0.7):
    """Backup provider - useful if Mistral's free tier is exhausted mid-testing."""
    from langchain_groq import ChatGroq

    return ChatGroq(
        model="llama-3.1-8b-instant",
        temperature=temperature,
        api_key=os.getenv("GROQ_API_KEY"),
    )


def get_gemini_model(temperature: float = 0.7):
    """Second backup provider."""
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(
        model="gemini-flash-lite-latest",
        temperature=temperature,
        google_api_key=os.getenv("GOOGLE_API_KEY"),
    )


def get_openrouter_model(temperature: float = 0.7):
    """
    OpenRouter is NOT OpenAI - it's a separate routing service that gives
    one API key access to models from Mistral, Meta, Google, and others,
    including free-tier models (slugs ending in ":free").

    It just speaks the same request/response format OpenAI's API uses,
    so LangChain's ChatOpenAI class works here - we simply point it at
    OpenRouter's base_url instead of OpenAI's, and use an OpenRouter key.
    No request ever reaches OpenAI's servers.
    """
    from langchain_openai import ChatOpenAI

    return ChatOpenAI(
        model=os.getenv("OPENROUTER_MODEL", "mistralai/mistral-small-3.1-24b-instruct:free"),
        temperature=temperature,
        api_key=os.getenv("OPENROUTER_API_KEY"),
        base_url="https://openrouter.ai/api/v1",
    )


PROVIDERS = {
    "mistral": get_mistral_model,
    "groq": get_groq_model,
    "gemini": get_gemini_model,
    "openrouter": get_openrouter_model,
}


def get_llm(provider: str | None = None, temperature: float = 0.7):
    """
    Single entry point the rest of the app calls.
    Falls back to DEFAULT_LLM_PROVIDER (mistral) if none is specified,
    and raises a clear error instead of silently picking something else.
    """
    name = (provider or DEFAULT_PROVIDER).lower()
    if name not in PROVIDERS:
        raise ValueError(f"Unknown provider '{name}'. Choose from: {list(PROVIDERS)}")
    return PROVIDERS[name](temperature=temperature)
