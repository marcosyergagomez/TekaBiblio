import unittest

from app.grounding import citations, grounding


class GroundingTest(unittest.TestCase):
    def test_rejects_a_date_the_tool_did_not_return(self) -> None:
        books = [
            {
                "materialId": "mat_lib_0001",
                "title": "Faro rojo",
                "copies": [{"dueAt": "2026-12-12"}],
            }
        ]
        self.assertEqual(grounding("Vuelve el 2026-12-12.", books), "ok")
        self.assertEqual(grounding("Vuelve el 2099-01-01.", books), "partial")

    def test_citations_are_unique(self) -> None:
        books = [
            {"materialId": "a", "title": "Uno"},
            {"materialId": "a", "title": "Uno"},
        ]
        self.assertEqual(len(citations(books)), 1)


if __name__ == "__main__":
    unittest.main()
