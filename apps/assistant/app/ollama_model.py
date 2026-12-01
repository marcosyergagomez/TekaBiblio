import json

from openai import APIConnectionError, APIStatusError, OpenAI

from app.config import OLLAMA_BASE_URL, OLLAMA_MODEL
from app.orchestrator import ModelTurn, ModelUnavailable, ToolCall


class OllamaModel:
    def __init__(self, base_url: str = OLLAMA_BASE_URL, model: str = OLLAMA_MODEL) -> None:
        self._model = model
        self._client = OpenAI(base_url=base_url, api_key="ollama")

    def complete(self, messages: list[dict], tools: list[dict]) -> ModelTurn:
        try:
            response = self._client.chat.completions.create(
                model=self._model,
                messages=messages,
                tools=tools,
                temperature=0.4,
            )
        except APIConnectionError as error:
            raise ModelUnavailable("Ollama no esta arrancado") from error
        except APIStatusError as error:
            raise ModelUnavailable("El modelo local no esta disponible") from error

        message = response.choices[0].message
        calls: list[ToolCall] = []
        raw_calls = []
        for call in message.tool_calls or []:
            try:
                arguments = json.loads(call.function.arguments or "{}")
            except json.JSONDecodeError:
                arguments = {}
            if not isinstance(arguments, dict):
                arguments = {}
            calls.append(ToolCall(id=call.id, name=call.function.name, arguments=arguments))
            raw_calls.append(
                {
                    "id": call.id,
                    "type": "function",
                    "function": {
                        "name": call.function.name,
                        "arguments": call.function.arguments or "{}",
                    },
                }
            )

        assistant_message = {"role": "assistant", "content": message.content or ""}
        if raw_calls:
            assistant_message["tool_calls"] = raw_calls
        return ModelTurn(
            content=message.content,
            tool_calls=calls,
            assistant_message=assistant_message,
        )
