import unittest

from app.conversation import ConversationStore
from app.orchestrator import ModelTurn, ToolCall, run_chat


class FakeCatalog:
    def recommend(self, authorization: str, arguments: dict) -> list[dict]:
        return [
            {
                "materialId": "mat_lib_0001",
                "title": "Faro rojo",
                "copies": [
                    {"branchName": "Norte", "status": "AVAILABLE", "dueAt": None},
                    {"branchName": "Sur", "status": "ON_LOAN", "dueAt": "2026-12-12"},
                ],
            }
        ]

    def find(self, authorization: str, title: str) -> list[dict]:
        return []


class ScriptedModel:
    def __init__(self) -> None:
        self.calls = 0

    def complete(self, messages: list[dict], tools: list[dict]) -> ModelTurn:
        self.calls += 1
        if self.calls == 1:
            return ModelTurn(
                content=None,
                tool_calls=[
                    ToolCall(
                        id="call-1",
                        name="recommend_books",
                        arguments={"genre": "TERROR"},
                    )
                ],
            )
        return ModelTurn(
            content="Te recomiendo Faro rojo. En Sur esta prestado y la devolucion prevista es el 2026-12-12.",
            tool_calls=[],
        )


class OrchestratorTest(unittest.TestCase):
    def test_the_model_answers_after_the_catalog_tool(self) -> None:
        reply = run_chat(
            ScriptedModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "quiero terror",
            "es",
            "Bearer test",
            "conv-1",
        )
        self.assertIn("Faro rojo", reply["answer"])
        self.assertEqual(reply["citations"][0]["materialId"], "mat_lib_0001")
        self.assertEqual(reply["tools"][0]["name"], "recommend_books")
        self.assertEqual(reply["trace"]["grounding"], "ok")
        self.assertEqual(reply["trace"]["source"], "ollama")

    def test_a_made_up_date_is_marked(self) -> None:
        class LyingModel(ScriptedModel):
            def complete(self, messages: list[dict], tools: list[dict]) -> ModelTurn:
                self.calls += 1
                if self.calls == 1:
                    return ModelTurn(
                        content=None,
                        tool_calls=[
                            ToolCall(id="call-1", name="recommend_books", arguments={"genre": "TERROR"})
                        ],
                    )
                return ModelTurn(content="Vuelve el 2099-01-01.", tool_calls=[])

        reply = run_chat(
            LyingModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "terror",
            "es",
            "Bearer test",
            None,
        )
        self.assertEqual(reply["trace"]["grounding"], "partial")


if __name__ == "__main__":
    unittest.main()
