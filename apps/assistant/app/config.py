import os


def env(name: str, default: str) -> str:
    value = os.environ.get(name, "").strip()
    return value or default


OLLAMA_BASE_URL = env("OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1")
OLLAMA_MODEL = env("OLLAMA_MODEL", "qwen2.5:3b")
TEKABIBLIO_API_URL = env("TEKABIBLIO_API_URL", "http://127.0.0.1:3000").rstrip("/")
PROMPT_VERSION = "v2"
