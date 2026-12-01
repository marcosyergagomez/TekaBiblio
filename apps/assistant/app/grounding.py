import re

DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")


def citations(books: list[dict]) -> list[dict]:
    seen: set[str] = set()
    result = []
    for book in books:
        material_id = book.get("materialId")
        title = book.get("title")
        if not isinstance(material_id, str) or material_id in seen:
            continue
        seen.add(material_id)
        result.append({"materialId": material_id, "title": title})
    return result


def allowed_dates(books: list[dict]) -> set[str]:
    dates: set[str] = set()
    for book in books:
        for copy in book.get("copies") or []:
            due = copy.get("dueAt")
            if isinstance(due, str) and due:
                dates.add(due[:10])
    return dates


def grounding(answer: str, books: list[dict]) -> str:
    if not books:
        return "ok"
    extra = set(DATE_RE.findall(answer)) - allowed_dates(books)
    return "partial" if extra else "ok"
