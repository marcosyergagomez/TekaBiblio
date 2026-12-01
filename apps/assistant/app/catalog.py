import json
from dataclasses import dataclass

from app.config import TEKABIBLIO_API_URL


class CatalogError(Exception):
    pass


def _items(payload: object) -> list[dict]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if isinstance(payload, dict) and isinstance(payload.get("items"), list):
        return [item for item in payload["items"] if isinstance(item, dict)]
    return []


@dataclass
class TekaBiblioClient:
    base_url: str = TEKABIBLIO_API_URL

    def recommend(self, authorization: str, arguments: dict) -> list[dict]:
        return self._post("/assistant/tools/recommend", authorization, arguments)

    def find(self, authorization: str, title: str) -> list[dict]:
        return self._post("/assistant/tools/find", authorization, {"title": title})

    def my_loans(self, authorization: str) -> dict:
        return self._object("/assistant/tools/mine", authorization, {})

    def rules(self, authorization: str) -> dict:
        return self._object("/assistant/tools/rules", authorization, {})

    def quote_price(self, authorization: str, title: str) -> list[dict]:
        payload = self._object("/assistant/tools/price", authorization, {"title": title})
        items = payload.get("items")
        return items if isinstance(items, list) else []

    def _post(self, path: str, authorization: str, body: dict) -> list[dict]:
        import httpx

        try:
            response = httpx.post(
                f"{self.base_url}{path}",
                json=body,
                headers={"Authorization": authorization},
                timeout=30,
            )
        except httpx.HTTPError as error:
            raise CatalogError("TekaBiblio no respondio") from error
        if response.status_code >= 400:
            raise CatalogError(f"TekaBiblio respondio {response.status_code}")
        return _items(response.json())

    def _object(self, path: str, authorization: str, body: dict) -> dict:
        import httpx

        try:
            response = httpx.post(
                f"{self.base_url}{path}",
                json=body,
                headers={"Authorization": authorization},
                timeout=30,
            )
        except httpx.HTTPError as error:
            raise CatalogError("TekaBiblio no respondio") from error
        if response.status_code >= 400:
            raise CatalogError(f"TekaBiblio respondio {response.status_code}")
        payload = response.json()
        return payload if isinstance(payload, dict) else {}


def run_tool(catalog: TekaBiblioClient, authorization: str, name: str, arguments: dict) -> object:
    if name == "recommend_books":
        return catalog.recommend(authorization, arguments)
    if name == "find_books":
        title = arguments.get("title", "")
        return catalog.find(authorization, str(title))
    if name == "my_loans":
        return catalog.my_loans(authorization)
    if name == "quote_price":
        return catalog.quote_price(authorization, str(arguments.get("title", "")))
    return {"error": f"unknown tool {name}"}


def tool_message(call_id: str, payload: object) -> dict:
    return {
        "role": "tool",
        "tool_call_id": call_id,
        "content": json.dumps(payload, ensure_ascii=False),
    }
