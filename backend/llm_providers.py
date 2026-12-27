from dotenv import load_dotenv

load_dotenv()


def get_llm(provider=None, temperature=0.7):
    if provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(model="gemini-flash-lite-latest", temperature=temperature)
    from langchain_groq import ChatGroq
    return ChatGroq(model="openai/gpt-oss-20b", temperature=temperature, timeout=60)
