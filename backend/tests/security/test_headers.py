from backend.tests.conftest import Api


def _check(headers) -> None:
    csp = headers["content-security-policy"]
    assert "default-src 'self'" in csp
    assert "script-src 'self'" in csp
    assert "frame-ancestors 'none'" in csp
    assert "http" not in csp  # no outside origins
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["referrer-policy"] == "no-referrer"
    assert "server" not in {k.lower() for k in headers}


def test_headers_on_every_kind_of_reply(api: Api) -> None:
    org = api.org()
    replies = [
        api.get("/api/health"),
        api.get("/api/organizations"),
        api.post("/api/organizations", json={"name": "x"}),
        api.get("/api/organizations/999"),
        api.post("/api/organizations", json={}),
        api.delete(f"/api/organizations/{org['id']}"),
        api.client.post("/api/organizations", content="x", headers={"Content-Type": "text/plain"}),
        api.client.get("/api/organizations", headers={"Host": "evil.example"}),
    ]
    for reply in replies:
        _check(reply.headers)
