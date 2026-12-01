import json
import uuid
from dataclasses import dataclass, field

from app.catalog import CatalogError, TekaBiblioClient, run_tool, tool_message
from app.config import PROMPT_VERSION
from app.conversation import ConversationStore
from app.grounding import citations, grounding
from app.intents import (
    account_text,
    is_own_account_question,
    is_private_question,
    is_rules_question,
    price_text,
    price_title,
    refusal,
    rules_text,
)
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
    if is_private_question(message):
        answer = refusal(locale)
        tools = [{"name": "refused", "ok": True}]
        store.remember(conversation_id, message, answer, tools)
        return _reply(conversation_id, answer, [], tools, None, "classifier")

    if is_rules_question(message):
        try:
            payload = catalog.rules(authorization)
        except CatalogError:
            payload = {"member": False, "levels": []}
        answer = rules_text(payload, message, locale)
        tools = [{"name": "rules", "ok": True}]
        store.remember(conversation_id, message, answer, tools)
        return _reply(conversation_id, answer, [], tools, None, "classifier")

    if is_own_account_question(message):
        try:
            payload = catalog.my_loans(authorization)
        except CatalogError:
            payload = {"loans": []}
        answer = account_text(payload, locale)
        tools = [{"name": "my_loans", "ok": True}]
        store.remember(conversation_id, message, answer, tools)
        return _reply(conversation_id, answer, [], tools, None, "classifier")

    quoted = price_title(message)
    if quoted:
        try:
            items = catalog.quote_price(authorization, quoted)
        except CatalogError:
            items = []
        answer = price_text(items, locale)
        tools = [{"name": "quote_price", "ok": True}]
        store.remember(conversation_id, message, answer, tools)
        return _reply(conversation_id, answer, [], tools, None, "classifier")

    messages = [{"role": "system", "content": system_prompt(locale)}]
    messages.extend(store.history(conversation_id))
    messages.append({"role": "user", "content": message})

    books: list[dict] = []
    tools_used: list[dict] = []
    genre = None

    for _ in range(4):
        try:
            turn = model.complete(messages, TOOLS)
        except ModelUnavailable:
            answer = model_unavailable_text(locale)
            store.remember(conversation_id, message, answer, tools_used)
            return _reply(
                conversation_id,
                answer,
                [],
                tools_used,
                genre,
                "unavailable",
            )
        if not turn.tool_calls:
            answer = (turn.content or "").strip() or (
                "No he podido responder. Prueba a pedir un estilo, por ejemplo terror."
            )
            answer = prefer_catalog_text(answer, books, locale)
            if books and _titles_missing(answer, books):
                answer = catalog_text(books, locale)
            elif _catalog_tool_ran(tools_used) and not books:
                answer = (
                    "No he encontrado ese titulo en TekaBiblio."
                    if locale != "en"
                    else "I could not find that title in TekaBiblio."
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


def _titles_missing(answer: str, books: list[dict]) -> bool:
    titles = [str(book.get("title")) for book in books if book.get("title")]
    if not titles:
        return False
    lowered = answer.lower()
    return not any(title.lower() in lowered for title in titles)


def _catalog_tool_ran(tools_used: list[dict]) -> bool:
    return any(
        tool.get("ok") and tool.get("name") in {"find_books", "recommend_books"}
        for tool in tools_used
    )


def prefer_catalog_text(answer: str, books: list[dict], locale: str) -> str:
    broken = (
        "recommend_books" in answer
        or "find_books" in answer
        or '"parameters"' in answer
        or answer.strip().startswith("{")
    )
    if not broken or not books:
        return answer
    return catalog_text(books, locale)


def model_unavailable_text(locale: str) -> str:
    if locale == "en":
        return "The model is not available. It did not finish the recommendation."
    return "El modelo no está disponible. No ha cerrado la recomendación."


def catalog_text(books: list[dict], locale: str) -> str:
    lines = []
    for book in books[:3]:
        title = book.get("title", "")
        parts = []
        for copy in book.get("copies") or []:
            branch = copy.get("branchName") or copy.get("branchId")
            status = copy.get("status")
            due = copy.get("dueAt")
            if status == "AVAILABLE":
                parts.append(f"libre en {branch}" if locale != "en" else f"free at {branch}")
            elif status == "ON_LOAN":
                parts.append(
                    f"prestado en {branch}, devolucion prevista {due}"
                    if locale != "en"
                    else f"on loan at {branch}, expected back {due}"
                )
        quote = book.get("quote")
        line = f"{title}: " + "; ".join(parts)
        if quote:
            line += f'. "{quote}"'
        lines.append(line)
    intro = "Esto es lo que hay en el catalogo:" if locale != "en" else "This is what the catalog has:"
    return intro + "\n" + "\n".join(lines)


def _reply(
    conversation_id: str,
    answer: str,
    books: list[dict],
    tools_used: list[dict],
    genre: str | None,
    source: str = "ollama",
) -> dict:
    return {
        "conversationId": conversation_id,
        "answer": answer,
        "citations": citations(books),
        "tools": tools_used,
        "trace": {
            "promptVersion": PROMPT_VERSION,
            "grounding": grounding(answer, books) if source != "unavailable" else "unavailable",
            "genre": genre,
            "source": source,
        },
    }
