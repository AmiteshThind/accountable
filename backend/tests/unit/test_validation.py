import pytest
from hypothesis import given
from hypothesis import strategies as st
from pydantic import BaseModel, ValidationError

from backend.domain.validation import (
    MAX_NAME,
    MAX_TEXT,
    Description,
    Money,
    Name,
    OptionalEmail,
    OptionalWebsite,
    normalize_email,
    normalize_website,
)


class Sample(BaseModel):
    name: Name
    email: OptionalEmail = None
    website: OptionalWebsite = None
    notes: Description | None = None
    value: Money = 0


@pytest.mark.parametrize("email", ["a@b.co", "priya.shah@harborhealth.example", " x+y@z.io "])
def test_good_emails(email: str) -> None:
    assert normalize_email(email) == email.strip()


@pytest.mark.parametrize("email", ["plain", "a@b", "@b.com", "a b@c.com", "a@b.c"])
def test_bad_emails(email: str) -> None:
    with pytest.raises(ValueError, match="email"):
        normalize_email(email)


@pytest.mark.parametrize(
    ("given_url", "expected"),
    [
        ("example.com", "https://example.com"),
        ("www.example.com/path?q=1", "https://www.example.com/path?q=1"),
        ("http://example.com", "http://example.com"),
        ("HTTPS://Example.com", "HTTPS://Example.com"),
        ("example.com:8080", "https://example.com:8080"),
        ("localhost:3000", "https://localhost:3000"),
    ],
)
def test_websites_get_https_added(given_url: str, expected: str) -> None:
    assert normalize_website(given_url) == expected


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "ftp://example.com",
        "mailto:a@b.com",
        "vbscript:msgbox",
        "https://",
        "not a url",
        "http://exa mple.com",
        "nodots",
        "https://example.com:99999",
    ],
)
def test_bad_websites_are_refused(url: str) -> None:
    with pytest.raises(ValueError):
        normalize_website(url)


def test_blank_optional_fields_become_none() -> None:
    sample = Sample(name="  Acme  ", email="", website="   ")
    assert sample.name == "Acme"
    assert sample.email is None
    assert sample.website is None


def test_name_is_required_and_limited() -> None:
    with pytest.raises(ValidationError):
        Sample(name="   ")
    with pytest.raises(ValidationError):
        Sample(name="x" * (MAX_NAME + 1))
    assert Sample(name="x" * MAX_NAME).name == "x" * MAX_NAME


def test_text_and_value_limits() -> None:
    with pytest.raises(ValidationError):
        Sample(name="a", notes="x" * (MAX_TEXT + 1))
    with pytest.raises(ValidationError):
        Sample(name="a", value=1_000_000_001)
    with pytest.raises(ValidationError):
        Sample(name="a", value=-1)


@given(st.text(max_size=300))
def test_random_text_never_crashes_website_check(text: str) -> None:
    try:
        result = normalize_website(text)
    except ValueError:
        return
    assert result.lower().startswith(("http://", "https://"))


@given(st.text(max_size=300))
def test_random_text_never_crashes_email_check(text: str) -> None:
    try:
        result = normalize_email(text)
    except ValueError:
        return
    assert "@" in result


@given(st.integers())
def test_random_values(value: int) -> None:
    try:
        sample = Sample(name="a", value=value)
    except ValidationError:
        assert value < 0 or value > 1_000_000_000
        return
    assert 0 <= sample.value <= 1_000_000_000
