import os

import pymysql
from fastapi import FastAPI
from pydantic import BaseModel, Field

from app.catalog import TekaBiblioClient
from app.conversation import ConversationStore
from app.ollama_model import OllamaModel
from app.orchestrator import ModelUnavailable, model_unavailable_text, run_chat


def _mysql_connection():
    host = os.environ.get("DB_HOST", "").strip()
    if not host:
        raise RuntimeError(
            "DB_HOST is required. The assistant stores the thread in MySQL and does not keep it in process memory."
        )
    return pymysql.connect(
        host=host,
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ.get("DB_USER", "root"),
        password=os.environ.get("DB_PASSWORD", ""),
        database=os.environ.get("DB_NAME", "tekabiblio"),
        autocommit=False,
        charset="utf8mb4",
    )


app = FastAPI(title="TekaBiblio assistant", version="2")
store = ConversationStore(connection=_mysql_connection())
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
        answer = model_unavailable_text(locale)
        return {
            "conversationId": conversation_id,
            "answer": answer,
            "citations": [],
            "tools": [],
            "trace": {
                "promptVersion": "v2",
                "grounding": "unavailable",
                "genre": None,
                "source": "unavailable",
            },
        }
