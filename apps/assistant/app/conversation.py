from threading import Lock


class ConversationStore:
    def __init__(self, limit: int = 8) -> None:
        self._limit = limit
        self._turns: dict[str, list[dict]] = {}
        self._lock = Lock()

    def history(self, conversation_id: str) -> list[dict]:
        with self._lock:
            return list(self._turns.get(conversation_id, []))

    def remember(self, conversation_id: str, user_text: str, assistant_text: str) -> None:
        with self._lock:
            turns = self._turns.setdefault(conversation_id, [])
            turns.append({"role": "user", "content": user_text})
            turns.append({"role": "assistant", "content": assistant_text})
            overflow = len(turns) - self._limit * 2
            if overflow > 0:
                del turns[:overflow]
