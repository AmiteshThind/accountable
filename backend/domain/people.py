"""A person's name and initials, worked out from their email address (A5)."""

import re


def _words(email: str) -> list[str]:
    local = email.split("@", 1)[0].split("+", 1)[0]
    return [word for word in re.split(r"[._-]+", local) if word]


def display_name(email: str) -> str:
    return " ".join(word[0].upper() + word[1:] for word in _words(email)) or email


def initials(email: str) -> str:
    words = _words(email) or [email]
    chosen = [words[0], words[-1]] if len(words) > 1 else words
    return "".join(word[0].upper() for word in chosen)
