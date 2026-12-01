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


def asks_for_duration(message: str) -> bool:
    text = _plain(message)
    needles = (
        "cuanto puedo tener",
        "cuanto tiempo",
        "durante cuanto",
        "cuanto dura",
        "cuantos dias",
    )
    return any(needle in text for needle in needles)


def is_rules_question(message: str) -> bool:
    text = _plain(message)
    needles = (
        "a la vez",
        "al mismo tiempo",
        "cuantos libros puedo",
        "cuantos puedo alquilar",
        "cuantos puedo tener",
        "puedo alquilar",
        "limite de prestamo",
        "puedo renovar",
        "reglas",
    )
    return asks_for_duration(message) or any(needle in text for needle in needles)


def asked_level(message: str) -> str | None:
    text = _plain(message)
    if "oro" in text:
        return "ORO"
    if "plata" in text:
        return "PLATA"
    if "bronce" in text:
        return "BRONCE"
    return None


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


def rules_text(payload: dict, message: str, locale: str) -> str:
    levels = {
        item.get("level"): item
        for item in payload.get("levels") or []
        if isinstance(item, dict)
    }
    named = asked_level(message)
    chosen = levels.get(named) if named and "puedo" not in _plain(message) else None
    if chosen is None and payload.get("member") and isinstance(payload.get("yours"), dict):
        chosen = payload["yours"]
    if chosen is None:
        summary = ", ".join(
            f"{item.get('level')} {item.get('loanLimit')}"
            for item in levels.values()
        )
        if locale == "en":
            return f"Simultaneous loan limits: {summary}."
        return f"Limites de prestamos a la vez: {summary}."

    limit = chosen.get("loanLimit")
    days = chosen.get("bookDays")
    renewals = chosen.get("renewalLimit")
    level = chosen.get("level")
    if payload.get("member") and payload.get("level") == level and asks_for_duration(message):
        if locale == "en":
            return (
                f"At {level} you can keep a book for {days} days "
                f"and renew it {renewals} times."
            )
        veces = "vez" if renewals == 1 else "veces"
        return (
            f"Con tu nivel {level} puedes tener un libro {days} dias. "
            f"Despues puedes renovarlo {renewals} {veces}."
        )
    if payload.get("member") and payload.get("level") == level:
        active = payload.get("activeLoans")
        slots = payload.get("slotsLeft")
        if locale == "en":
            return (
                f"At {level} you can borrow {limit} items at once. "
                f"You have {active} active, so {slots} slots are left. "
                f"A book lasts {days} days and can be renewed {renewals} times."
            )
        huecos = "hueco" if slots == 1 else "huecos"
        veces = "vez" if renewals == 1 else "veces"
        activos = "activo" if active == 1 else "activos"
        return (
            f"Con tu nivel {level} puedes tener {limit} prestamos a la vez. "
            f"Ahora tienes {active} {activos}, asi que te quedan {slots} {huecos}. "
            f"Un libro dura {days} dias y puedes renovarlo {renewals} {veces}."
        )
    if locale == "en":
        return (
            f"{level} can have {limit} loans at once, keep a book for {days} days "
            f"and renew it {renewals} times."
        )
    return (
        f"Un socio {level} puede tener {limit} prestamos a la vez, "
        f"un libro durante {days} dias y renovarlo {renewals} veces."
    )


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
