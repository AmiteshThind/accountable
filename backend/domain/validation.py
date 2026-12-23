"""Validation of emails and websites (R6), and the length limits (X4)."""

import re
from typing import Annotated
from urllib.parse import urlsplit

from pydantic import AfterValidator, BeforeValidator, Field, StringConstraints

MAX_NAME = 200
MAX_EMAIL = 254
MAX_PHONE = 50
MAX_JOB_TITLE = 200
MAX_INDUSTRY = 100
MAX_WEBSITE = 2048
MAX_TEXT = 5000
MAX_VALUE = 1_000_000_000

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$")
_SCHEME = re.compile(r"^([a-zA-Z][a-zA-Z0-9+.\-]*):")
_HOST = re.compile(r"^[a-z0-9]([a-z0-9\-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9\-]*[a-z0-9])?)*$")


def normalize_email(value: str) -> str:
    email = value.strip()
    if not _EMAIL.match(email):
        raise ValueError("Enter an email address like name@example.com.")
    return email


def normalize_website(value: str) -> str:
    """Adds `https://` when there's no scheme, and refuses anything that isn't http or https."""
    url = value.strip()
    if any(ch.isspace() for ch in url):
        raise ValueError("Enter a web address like example.com, with no spaces.")
    if "://" in url:
        scheme = url.split("://", 1)[0].lower()
        if scheme not in ("http", "https"):
            raise ValueError("Websites must start with http:// or https://.")
    else:
        match = _SCHEME.match(url)
        if match:
            rest = url[match.end() :]
            port = rest.split("/", 1)[0]
            if "." not in match.group(1) and not (port.isdigit() and match.group(1).lower() == "localhost"):
                raise ValueError("Websites must start with http:// or https://.")
        url = "https://" + url
    try:
        parts = urlsplit(url)
        _ = parts.port
    except ValueError as error:
        raise ValueError("Enter a web address like example.com.") from error
    host = (parts.hostname or "").lower()
    if not host or not _HOST.match(host) or ("." not in host and host != "localhost"):
        raise ValueError("Enter a web address like example.com.")
    return url


def _refuse_null_characters(value: object) -> None:
    if isinstance(value, str) and "\x00" in value:
        raise ValueError("This has a character that can't be saved. Type it again.")


def _blank_to_none(value: object) -> object:
    _refuse_null_characters(value)
    if isinstance(value, str) and value.strip() == "":
        return None
    return value


def _required_text(value: object) -> object:
    _refuse_null_characters(value)
    if isinstance(value, str):
        value = value.strip()
        if not value:
            raise ValueError("This is required.")
    return value


# Pydantic field types with the limits built in.
Name = Annotated[str, BeforeValidator(_required_text), Field(min_length=1, max_length=MAX_NAME)]
Description = Annotated[str, BeforeValidator(_required_text), Field(min_length=1, max_length=MAX_TEXT)]


_Email = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=MAX_EMAIL), AfterValidator(normalize_email)
]
_Website = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=MAX_WEBSITE), AfterValidator(normalize_website)
]


_Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_PHONE)]
_JobTitle = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_JOB_TITLE)]
_Industry = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_INDUSTRY)]
_Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_TEXT)]

OptionalPhone = Annotated[_Phone | None, BeforeValidator(_blank_to_none)]
OptionalJobTitle = Annotated[_JobTitle | None, BeforeValidator(_blank_to_none)]
OptionalIndustry = Annotated[_Industry | None, BeforeValidator(_blank_to_none)]
OptionalNotes = Annotated[_Notes | None, BeforeValidator(_blank_to_none)]
OptionalEmail = Annotated[_Email | None, BeforeValidator(_blank_to_none)]
OptionalWebsite = Annotated[_Website | None, BeforeValidator(_blank_to_none)]
Money = Annotated[int, Field(ge=0, le=MAX_VALUE)]
Percent = Annotated[int, Field(ge=0, le=100)]
