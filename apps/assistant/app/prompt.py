PROMPT_VERSION = "v2"

GENRES = (
    "TERROR, ROMANTICO, FANTASIA, CIENCIA_FICCION, POLICIACO, "
    "HISTORICO, AVENTURA, DRAMA, HUMOR, NO_FICCION"
)


def system_prompt(locale: str) -> str:
    language = "Spanish" if locale != "en" else "English"
    return (
        "You are the TekaBiblio reading assistant. Talk with the member in "
        f"{language}. You may ask a short follow-up when the request is ambiguous. "
        "For any book title, rating, review quote, branch, availability or return date, "
        "call a tool first and use only that JSON. Do not invent books. "
        f"Genres: {GENRES}. "
        "Branches: branch_norte, branch_sur, branch_este, branch_oeste, branch_centro. "
        "If the member wants something they can take today, set availableOnly true. "
        "Quote a review only when the tool returned that exact text. "
        "Questions about the caller's own loans must use my_loans. "
        "Questions about a price must use quote_price. "
        "Never answer who borrowed a copy, and never list other members, emails or debts. "
        "You have no tool for that. Refuse those questions."
    )


TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "recommend_books",
            "description": (
                "Recommend TekaBiblio books of one genre using member reviews. "
                "Each copy includes branch, status and expected return date."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "genre": {"type": "string", "enum": GENRES.split(", ")},
                    "query": {"type": "string"},
                    "branchId": {"type": "string"},
                    "availableOnly": {"type": "boolean"},
                    "limit": {"type": "integer"},
                },
                "required": ["genre"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "find_books",
            "description": "Find books by title and return their copies, branches and loan dates.",
            "parameters": {
                "type": "object",
                "properties": {"title": {"type": "string"}},
                "required": ["title"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "my_loans",
            "description": (
                "Loans of the signed-in member only: title, days left, expected return and price. "
                "It cannot see other members."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "quote_price",
            "description": "Price of a catalog title for the signed-in member's level.",
            "parameters": {
                "type": "object",
                "properties": {"title": {"type": "string"}},
                "required": ["title"],
            },
        },
    },
]
