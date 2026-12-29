from dotenv import load_dotenv

load_dotenv()


def get_llm(provider=None, temperature=0.7):
    if provider not in (None, "gemini"):
        raise ValueError("Unsupported script provider")
    from langchain_google_genai import ChatGoogleGenerativeAI
    return ChatGoogleGenerativeAI(model="gemini-flash-lite-latest", temperature=temperature)
