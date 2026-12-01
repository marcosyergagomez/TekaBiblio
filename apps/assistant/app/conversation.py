import json
from threading import Lock


class ConversationStore:
    """Short thread of user and assistant turns.

    The in-memory dict and MySQL keep the same cap: `limit` pairs.
    The caller token is never written.
    """

    def __init__(self, limit: int = 8, connection=None) -> None:
        self._limit = limit
        self._connection = connection
        self._turns: dict[str, list[dict]] = {}
        self._lock = Lock()
        if connection is not None:
            self._ensure_schema()

    def history(self, conversation_id: str) -> list[dict]:
        return [
            {"role": record["role"], "content": record["content"]}
            for record in self.records(conversation_id)
        ]

    def records(self, conversation_id: str) -> list[dict]:
        with self._lock:
            if self._connection is not None:
                return self._records_sql(conversation_id)
            return list(self._turns.get(conversation_id, []))

    def remember(
        self,
        conversation_id: str,
        user_text: str,
        assistant_text: str,
        tools: list | None = None,
    ) -> None:
        user_turn = {"role": "user", "content": user_text, "tools": None}
        assistant_turn = {
            "role": "assistant",
            "content": assistant_text,
            "tools": tools or None,
        }
        with self._lock:
            if self._connection is not None:
                self._remember_sql(conversation_id, user_turn, assistant_turn)
                return
            turns = self._turns.setdefault(conversation_id, [])
            turns.extend([user_turn, assistant_turn])
            self._trim(turns)

    def _trim(self, turns: list[dict]) -> None:
        overflow = len(turns) - self._limit * 2
        if overflow > 0:
            del turns[:overflow]

    def _ensure_schema(self) -> None:
        with self._connection.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS assistant_conversations (
                  id VARCHAR(64) PRIMARY KEY,
                  updated_at DATETIME NOT NULL
                )
                """
            )
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS assistant_turns (
                  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
                  conversation_id VARCHAR(64) NOT NULL,
                  position INT NOT NULL,
                  role VARCHAR(16) NOT NULL,
                  body TEXT NOT NULL,
                  tools JSON NULL,
                  CONSTRAINT fk_assistant_turns_conversation
                    FOREIGN KEY (conversation_id) REFERENCES assistant_conversations (id),
                  INDEX idx_assistant_turns_order (conversation_id, position)
                )
                """
            )
        self._connection.commit()

    def _remember_sql(self, conversation_id: str, user_turn: dict, assistant_turn: dict) -> None:
        with self._connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO assistant_conversations (id, updated_at)
                VALUES (%s, UTC_TIMESTAMP())
                ON DUPLICATE KEY UPDATE updated_at = UTC_TIMESTAMP()
                """,
                (conversation_id,),
            )
            cursor.execute(
                """
                SELECT COALESCE(MAX(position), 0)
                FROM assistant_turns
                WHERE conversation_id = %s
                """,
                (conversation_id,),
            )
            position = int(cursor.fetchone()[0])
            for turn in (user_turn, assistant_turn):
                position += 1
                cursor.execute(
                    """
                    INSERT INTO assistant_turns
                      (conversation_id, position, role, body, tools)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        conversation_id,
                        position,
                        turn["role"],
                        turn["content"],
                        _dump_tools(turn["tools"]),
                    ),
                )
            cursor.execute(
                """
                SELECT id
                FROM assistant_turns
                WHERE conversation_id = %s
                ORDER BY position ASC, id ASC
                """,
                (conversation_id,),
            )
            ids = [row[0] for row in cursor.fetchall()]
            overflow = len(ids) - self._limit * 2
            if overflow > 0:
                stale = ids[:overflow]
                placeholders = ", ".join(["%s"] * len(stale))
                cursor.execute(
                    f"DELETE FROM assistant_turns WHERE id IN ({placeholders})",
                    stale,
                )
        self._connection.commit()

    def _records_sql(self, conversation_id: str) -> list[dict]:
        with self._connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT role, body, tools
                FROM assistant_turns
                WHERE conversation_id = %s
                ORDER BY position ASC, id ASC
                """,
                (conversation_id,),
            )
            return [
                {
                    "role": role,
                    "content": body,
                    "tools": _load_tools(tools),
                }
                for role, body, tools in cursor.fetchall()
            ]


def _dump_tools(tools: list | None) -> str | None:
    if not tools:
        return None
    return json.dumps(tools, ensure_ascii=False)


def _load_tools(raw) -> list | None:
    if raw is None:
        return None
    if isinstance(raw, (bytes, bytearray)):
        raw = raw.decode("utf-8")
    if isinstance(raw, str):
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else None
    if isinstance(raw, list):
        return raw
    return None
