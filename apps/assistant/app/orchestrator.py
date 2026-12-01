import json
import uuid
from dataclasses import dataclass, field

from app.catalog import CatalogError, TekaBiblioClient, run_tool, tool_message
from app.config import PROMPT_VERSION
from app.conversation import ConversationStore
from app.grounding import citations, grounding
from app.prompt import TOOLS, system_prompt


class ModelUnavailable(Exception):
    pass


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict


@dataclass
class ModelTurn:
    content: str | None
    tool_calls: list[ToolCall] = field(default_factory=list)
    assistant_message: dict | None = None


class ChatModel:
    def complete(self, messages: list[dict], tools: list[dict]) -> ModelTurn:
        raise NotImplementedError


def assistant_message(turn: ModelTurn) -> dict:
    if turn.assistant_message is not None:
        return turn.assistant_message
    message: dict = {"role": "assistant", "content": turn.content or ""}
    if turn.tool_calls:
        message["tool_calls"] = [
            {
                "id": call.id,
                "type": "function",
                "function": {
                    "name": call.name,
                    "arguments": json.dumps(call.arguments, ensure_ascii=False),
                },
            }
            for call in turn.tool_calls
        ]
    return message


def run_chat(
    model: ChatModel,
    catalog: TekaBiblioClient,
    store: ConversationStore,
    message: str,
    locale: str,
    authorization: str,
    conversation_id: str | None,
) -> dict:
    conversation_id = conversation_id or str(uuid.uuid4())
    messages = [{"role": "system", "content": system_prompt(locale)}]
    messages.extend(store.history(conversation_id))
    messages.append({"role": "user", "content": message})

    books: list[dict] = []
    tools_used: list[dict] = []
    genre = None

    for _ in range(4):
        turn = model.complete(messages, TOOLS)
        if not turn.tool_calls:
            answer = (turn.content or "").strip() or (
                "No he podido responder. Prueba a pedir un estilo, por ejemplo terror."
            )
            store.remember(conversation_id, message, answer)
            return _reply(conversation_id, answer, books, tools_used, genre)

        messages.append(assistant_message(turn))
        for call in turn.tool_calls:
            if call.name == "recommend_books" and isinstance(call.arguments.get("genre"), str):
                genre = call.arguments["genre"]
            try:
                payload = run_tool(catalog, authorization, call.name, call.arguments)
                tools_used.append({"name": call.name, "ok": True})
                if isinstance(payload, list):
                    books.extend(payload)
            except CatalogError as error:
                payload = {"error": str(error)}
                tools_used.append({"name": call.name, "ok": False})
            messages.append(tool_message(call.id, payload))

    answer = "Sigo sin poder cerrar la consulta. Pide un estilo concreto, como terror o romantico."
    store.remember(conversation_id, message, answer)
    return _reply(conversation_id, answer, books, tools_used, genre)


def _reply(
    conversation_id: str,
    answer: str,
    books: list[dict],
    tools_used: list[dict],
    genre: str | None,
) -> dict:
    return {
        "conversationId": conversation_id,
        "answer": answer,
        "citations": citations(books),
        "tools": tools_used,
        "trace": {
            "promptVersion": PROMPT_VERSION,
            "grounding": grounding(answer, books),
            "genre": genre,
            "source": "ollama",
        },
    }
