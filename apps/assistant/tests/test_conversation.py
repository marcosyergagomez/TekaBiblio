import os
import unittest
import uuid

import pymysql

from app.conversation import ConversationStore


def _admin_connection():
    return pymysql.connect(
        host=os.environ.get("DB_HOST", "127.0.0.1"),
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ.get("DB_USER", "root"),
        password=os.environ.get("DB_PASSWORD", "root"),
        autocommit=True,
        charset="utf8mb4",
    )


def _open_database(name: str):
    admin = _admin_connection()
    try:
        with admin.cursor() as cursor:
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{name}`")
    finally:
        admin.close()
    return pymysql.connect(
        host=os.environ.get("DB_HOST", "127.0.0.1"),
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ.get("DB_USER", "root"),
        password=os.environ.get("DB_PASSWORD", "root"),
        database=name,
        autocommit=False,
        charset="utf8mb4",
    )


class ConversationMysqlTest(unittest.TestCase):
    def setUp(self) -> None:
        self.database = os.environ.get("DB_NAME", "tekabiblio_assistant_test")
        self.left = _open_database(self.database)
        self.right = _open_database(self.database)
        self.conversation_id = f"conv-{uuid.uuid4().hex}"

    def tearDown(self) -> None:
        for connection in (self.left, self.right):
            try:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "DELETE FROM assistant_turns WHERE conversation_id = %s",
                        (self.conversation_id,),
                    )
                    cursor.execute(
                        "DELETE FROM assistant_conversations WHERE id = %s",
                        (self.conversation_id,),
                    )
                connection.commit()
            finally:
                connection.close()

    def test_a_new_process_rehydrates_the_thread_without_the_token(self) -> None:
        token = "Bearer secret-token"
        original = ConversationStore(limit=2, connection=self.left)
        original.remember(
            self.conversation_id,
            "cuanto me queda para devolver",
            "Te queda Faro rojo, 6 dias.",
            [{"name": "my_loans", "ok": True}],
        )

        restarted = ConversationStore(limit=2, connection=self.right)
        first = restarted.records(self.conversation_id)
        self.assertEqual(first[1]["tools"], [{"name": "my_loans", "ok": True}])
        self.assertEqual(first[1]["content"], "Te queda Faro rojo, 6 dias.")

        original.remember(self.conversation_id, "uno", "primera")
        original.remember(self.conversation_id, "dos", "segunda")
        original.remember(self.conversation_id, "tres", "tercera")
        fresh = _open_database(self.database)
        self.addCleanup(fresh.close)
        reloaded = ConversationStore(limit=2, connection=fresh)
        records = reloaded.records(self.conversation_id)
        self.assertEqual(
            [record["content"] for record in records],
            ["dos", "segunda", "tres", "tercera"],
        )
        self.assertEqual(
            reloaded.history(self.conversation_id)[0],
            {"role": "user", "content": "dos"},
        )

        with fresh.cursor() as cursor:
            cursor.execute("SHOW COLUMNS FROM assistant_turns")
            columns = {row[0] for row in cursor.fetchall()}
            cursor.execute("SHOW COLUMNS FROM assistant_conversations")
            columns.update(row[0] for row in cursor.fetchall())
            cursor.execute(
                "SELECT body, tools FROM assistant_turns WHERE conversation_id = %s",
                (self.conversation_id,),
            )
            stored = cursor.fetchall()

        self.assertFalse(columns & {"token", "authorization", "access_token"})
        blob = " ".join("" if value is None else str(value) for row in stored for value in row)
        self.assertNotIn(token, blob)
        self.assertNotIn("secret-token", blob)


if __name__ == "__main__":
    unittest.main()
