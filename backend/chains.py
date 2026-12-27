"""
chains.py
---------
LAYER 3: chains.

This is the piece the PDF calls "the website writes a short script... using
a language model." In LangChain, a "chain" is just: prompt -> model -> output
parser, wired together with the pipe operator (LCEL - LangChain Expression
Language). Piping is the core LangChain idea: each component takes the
previous component's output as its input.

    script_chain = script_prompt | llm | StrOutputParser()

Reading that line out loud: "take the script_prompt, pipe it into the llm,
pipe that result into a plain-string parser." Calling .invoke({...}) on the
whole pipeline runs all three steps in one go.
"""

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate

from llm_providers import get_llm
from prompts import (
    short_script_prompt,
    long_script_prompt,
    short_regenerate_prompt,
    long_regenerate_prompt,
)


DURATION_MAP = {
    "10s": "10 seconds",
    "20s": "20 seconds",
    "40s": "40 seconds",
    "1m": "1 minute (60 seconds)",
    "90s": "90 seconds",
    "short": "90 seconds",
}


def build_script_chain(provider: str | None = None, length: str = "short"):
    """
    Returns a fresh chain bound to whichever provider is requested.
    We rebuild it per-request (instead of a global singleton) so the
    'provider' query param can switch between Groq/Gemini live.
    """
    llm = get_llm(provider)
    if length == "long":
        prompt = long_script_prompt
    else:
        target = DURATION_MAP.get(length, "90 seconds")
        from prompts import SHORT_SYSTEM_PROMPT, SCRIPT_HUMAN_PROMPT
        prompt_text = SHORT_SYSTEM_PROMPT.replace(
            "Maximum total: 90 seconds",
            f"Maximum total duration MUST BE STRICTLY: {target}. Do NOT include timestamps or time markers in the script."
        )
        prompt = ChatPromptTemplate.from_messages([
            ("system", prompt_text),
            ("human", SCRIPT_HUMAN_PROMPT),
        ])
    return prompt | llm | StrOutputParser()


def build_regenerate_chain(provider: str | None = None, length: str = "short"):
    llm = get_llm(provider)
    if length == "long":
        prompt = long_regenerate_prompt
    else:
        target = DURATION_MAP.get(length, "90 seconds")
        from prompts import SHORT_SYSTEM_PROMPT, REGENERATE_HUMAN_PROMPT
        prompt_text = SHORT_SYSTEM_PROMPT.replace(
            "Maximum total: 90 seconds",
            f"Maximum total duration MUST BE STRICTLY: {target}. Do NOT include timestamps or time markers in the script."
        )
        prompt = ChatPromptTemplate.from_messages([
            ("system", prompt_text),
            ("human", REGENERATE_HUMAN_PROMPT),
        ])
    return prompt | llm | StrOutputParser()


def generate_script(topic, provider=None, length="short", language="Roman Urdu", style="Explainer", rewrite=False):
    if language == "Roman Urdu" and style == "Explainer":
        build = build_regenerate_chain if rewrite else build_script_chain
        return build(provider, length).invoke({"topic": topic})
    target = "3 to 6 minutes" if length == "long" else DURATION_MAP.get(length, "90 seconds")
    instruction = (f"Write a {style} video voiceover in {language} lasting about {target}. "
                   "Return only spoken text, with a hook and a clear ending. No title, headings or timestamps.")
    if rewrite:
        instruction += " Use a fresh angle and a different opening."
    prompt = ChatPromptTemplate.from_messages([("system", instruction), ("human", "{topic}")])
    return (prompt | get_llm(provider) | StrOutputParser()).invoke({"topic": topic})
