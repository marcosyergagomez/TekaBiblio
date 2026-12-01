import re
import unicodedata


def _plain(message: str) -> str:
    text = unicodedata.normalize("NFD", message.lower())
    return "".join(char for char in text if unicodedata.category(char) != "Mn")


def is_private_question(message: str) -> bool:
    text = _plain(message)
    needles = (
        "quien tiene",
        "quien lo tiene",
        "a quien",
        "usuarios oro",
        "socios oro",
        "usuarios plata",
        "usuarios bronce",
        "lista de socios",
        "lista de usuarios",
        "email de",
        "correo de",
        "deuda de",
        "prestamos de otro",
        "que socio",
        "dime los usuarios",
        "dime los socios",
    )
    return any(needle in text for needle in needles)


def is_own_account_question(message: str) -> bool:
    text = _plain(message)
    needles = (
        "me queda",
        "me quedan",
        "mis prestamo",
        "mis libro",
        "he alquilado",
        "he cogido",
        "tengo que devolver",
        "debo devolver",
        "cuando devuelvo",
        "cuanto tardo en devolver",
        "mis alquileres",
        "he sacado",
    )
    return any(needle in text for needle in needles)


def price_title(message: str) -> str | None:
    text = message.strip()
    match = re.search(r"cuesta(?:n)?\s+(.+)$", text, flags=re.IGNORECASE)
    if not match:
        return None
    title = match.group(1).strip(" ?.")
    return title or None


def refusal(locale: str) -> str:
    if locale == "en":
        return "I can only talk about your own loans and the public catalog. I can't list other members."
    return (
        "Solo puedo hablar de tus prestamos y del catalogo. "
        "No puedo decir quien tiene un libro ni listar otros socios."
    )


def account_text(payload: dict, locale: str) -> str:
    if payload.get("member") is False:
        if locale == "en":
            return (
                "This account has no member profile, so it has no loans. "
                "You can still ask about the catalog and prices."
            )
        return (
            "Esta cuenta no tiene ficha de socio, asi que no tiene prestamos. "
            "Puedes preguntar por el catalogo y los precios."
        )
    loans = [item for item in payload.get("loans") or [] if isinstance(item, dict)]
    active = [item for item in loans if item.get("status") == "ACTIVE"]
    if not active:
        returned = [item.get("title") for item in loans if item.get("title")]
        if returned:
            joined = ", ".join(str(title) for title in returned[:8])
            return (
                f"You have no active loans. You already returned: {joined}."
                if locale == "en"
                else f"No tienes prestamos activos. Ya devolviste: {joined}."
            )
        return (
            "You have no loans on this account."
            if locale == "en"
            else "No tienes prestamos en esta cuenta."
        )
    lines = []
    for loan in active:
        if locale == "en":
            lines.append(
                f"{loan.get('title')}: {loan.get('daysRemaining')} days left. "
                f"Expected return on {loan.get('dueAt')}. "
                f"Loan price {loan.get('finalPrice')} EUR."
            )
        else:
            lines.append(
                f"{loan.get('title')}: te quedan {loan.get('daysRemaining')} dias. "
                f"Devolucion prevista el {loan.get('dueAt')}. "
                f"El prestamo costo {loan.get('finalPrice')} EUR."
            )
    return "\n".join(lines)


def price_text(items: list[dict], locale: str) -> str:
    if not items:
        return "No esta en el catalogo." if locale != "en" else "It is not in the catalog."
    lines = []
    for item in items:
        if locale == "en":
            lines.append(
                f"{item.get('title')}: {item.get('finalPrice')} EUR "
                f"for your level ({item.get('membershipLevel') or 'base'})."
            )
        else:
            lines.append(
                f"{item.get('title')}: {item.get('finalPrice')} EUR "
                f"con tu nivel ({item.get('membershipLevel') or 'base'})."
            )
    return "\n".join(lines)
