import pytest
from fastapi.testclient import TestClient

from backend.core.security import host_is_allowed


@pytest.mark.parametrize(
    "host", ["127.0.0.1", "127.0.0.1:8765", "localhost", "localhost:5173", "LOCALHOST:1"]
)
def test_local_hosts_are_allowed(host: str) -> None:
    assert host_is_allowed(host)


@pytest.mark.parametrize(
    "host",
    [
        "evil.example",
        "evil.example:8765",
        "127.0.0.1.evil.example",
        "localhost.evil",
        "[::1]:8765",
        "",
        "0.0.0.0",
        "localhost:abc",
    ],
)
def test_other_hosts_are_refused(host: str) -> None:
    assert not host_is_allowed(host)


RENDER = "accountable.onrender.com"


def test_the_apps_own_name_is_allowed_on_render() -> None:
    for host in (RENDER, f"{RENDER}:443", "Accountable.onrender.com", "127.0.0.1"):
        assert host_is_allowed(host, RENDER)
    for host in (
        "other.onrender.com",
        f"{RENDER}.evil.example",
        f"evil-{RENDER}",
        f"{RENDER}@evil.example",
        "",
    ):
        assert not host_is_allowed(host, RENDER)
    assert not host_is_allowed(RENDER)


def test_unknown_host_header_gets_400(client: TestClient) -> None:
    response = client.get("/api/organizations", headers={"Host": "attacker.example"})
    assert response.status_code == 400
    assert "isn't allowed" in response.json()["detail"]
    write = client.post("/api/organizations", json={"name": "x"}, headers={"Host": "attacker.example:8765"})
    assert write.status_code == 400


def test_no_cors_headers_are_sent(client: TestClient) -> None:
    origin = {"Origin": "https://evil.example"}
    response = client.get("/api/organizations", headers=origin)
    assert not any(h.lower().startswith("access-control-") for h in response.headers)
    preflight = client.options(
        "/api/organizations",
        headers={
            **origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code >= 400
    assert not any(h.lower().startswith("access-control-") for h in preflight.headers)
