from fastapi import FastAPI
from pydantic import BaseModel, Field

from app.catalog import TekaBiblioClient
from app.conversation import ConversationStore
from app.ollama_model import OllamaModel
from app.orchestrator import ModelUnavailable, run_chat

app = FastAPI(title="TekaBiblio assistant", version="2")
store = ConversationStore()
model = OllamaModel()
catalog = TekaBiblioClient()


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    locale: str = "es"
    conversationId: str | None = None
    authorization: str = Field(min_length=8)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/v1/chat")
def chat(body: ChatRequest) -> dict:
    locale = "en" if body.locale == "en" else "es"
    try:
        return run_chat(
            model,
            catalog,
            store,
            body.message,
            locale,
            body.authorization,
            body.conversationId,
        )
    except ModelUnavailable:
        conversation_id = body.conversationId or "local"
        if locale == "en":
            answer = (
                "The local model is not running. Start Ollama and pull qwen2.5:3b. "
                "The catalog and reviews still work."
            )
        else:
            answer = (
                "El modelo local no esta arrancado. Inicia Ollama y descarga qwen2.5:3b. "
                "El catalogo y las resenas siguen disponibles."
            )
        return {
            "conversationId": conversation_id,
            "answer": answer,
            "citations": [],
            "tools": [],
            "trace": {
                "promptVersion": "v2",
                "grounding": "ok",
                "genre": None,
                "source": "ollama",
            },
        }
