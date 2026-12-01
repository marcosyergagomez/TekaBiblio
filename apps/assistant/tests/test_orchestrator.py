import unittest

from app.conversation import ConversationStore
from app.orchestrator import ModelTurn, ModelUnavailable, ToolCall, run_chat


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

    def my_loans(self, authorization: str) -> dict:
        return {
            "loans": [
                {
                    "title": "Faro rojo",
                    "status": "ACTIVE",
                    "daysRemaining": 6,
                    "dueAt": "2026-12-07",
                    "finalPrice": 2,
                }
            ]
        }

    def quote_price(self, authorization: str, title: str) -> list[dict]:
        return []

    def rules(self, authorization: str) -> dict:
        return {
            "member": True,
            "level": "BRONCE",
            "activeLoans": 1,
            "slotsLeft": 1,
            "yours": {
                "level": "BRONCE",
                "loanLimit": 2,
                "bookDays": 14,
                "renewalLimit": 1,
            },
            "levels": [],
        }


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
        self.assertNotIn("2099", reply["answer"])
        self.assertIn("Faro rojo", reply["answer"])
        self.assertEqual(reply["trace"]["grounding"], "ok")
        self.assertNotIn("2099-01-01", reply["answer"])

    def test_own_loans_skip_the_model_and_other_members(self) -> None:
        model = ScriptedModel()
        own = run_chat(
            model,
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "cuanto me queda para devolver",
            "es",
            "Bearer test",
            "conv-own",
        )
        self.assertEqual(model.calls, 0)
        self.assertEqual(own["trace"]["source"], "classifier")
        self.assertNotEqual(own["trace"]["source"], "ollama")
        self.assertIn("Faro rojo", own["answer"])
        self.assertIn("6", own["answer"])

        hidden = run_chat(
            ScriptedModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "dime los usuarios oro",
            "es",
            "Bearer test",
            "conv-hidden",
        )
        self.assertIn("No puedo", hidden["answer"])

        rules = run_chat(
            ScriptedModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "cuantos libros puedo alquilar a la vez",
            "es",
            "Bearer test",
            "conv-rules",
        )
        self.assertIn("2 prestamos", rules["answer"])
        self.assertIn("BRONCE", rules["answer"])

        duration = run_chat(
            ScriptedModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "Cuanto puedo tener un libro?",
            "es",
            "Bearer test",
            "conv-days",
        )
        self.assertIn("14 dias", duration["answer"])
        self.assertNotIn("precio", duration["answer"])

    def test_a_model_that_dies_mid_recommendation_is_not_presented_as_done(self) -> None:
        class DyingModel(ScriptedModel):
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
                raise ModelUnavailable("Ollama se cayo")

        reply = run_chat(
            DyingModel(),
            FakeCatalog(),  # type: ignore[arg-type]
            ConversationStore(),
            "quiero terror",
            "es",
            "Bearer test",
            "conv-dead",
        )
        self.assertEqual(reply["trace"]["source"], "unavailable")
        self.assertNotEqual(reply["trace"]["source"], "ollama")
        self.assertIn("no está disponible", reply["answer"])
        self.assertNotIn("Faro rojo", reply["answer"])
        self.assertEqual(reply["citations"], [])


if __name__ == "__main__":
    unittest.main()
