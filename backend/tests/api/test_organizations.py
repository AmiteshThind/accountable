from backend.tests.conftest import Api


def test_create_read_list_update_delete(api: Api) -> None:
    created = api.org(name="Northwind Foods", website="northwind.example", industry="Food", notes="Hi")
    assert created["website"] == "https://northwind.example"
    assert created["contact_count"] == 0

    got = api.get(f"/api/organizations/{created['id']}").json()
    assert got["name"] == "Northwind Foods"
    assert got["contacts"] == [] and got["deals"] == []

    assert [o["name"] for o in api.get("/api/organizations").json()] == ["Northwind Foods"]

    updated = api.patch(f"/api/organizations/{created['id']}", json={"industry": "Wholesale"}).json()
    assert updated["industry"] == "Wholesale"
    assert updated["name"] == "Northwind Foods"

    assert api.delete(f"/api/organizations/{created['id']}").status_code == 204
    assert api.get(f"/api/organizations/{created['id']}").status_code == 404


def test_name_is_required(api: Api) -> None:
    response = api.post("/api/organizations", json={"industry": "x"})
    assert response.status_code == 422
    assert response.json()["detail"] == "Name is required."
    response = api.post("/api/organizations", json={"name": "  "})
    assert response.status_code == 422
    assert response.json()["fields"]["name"] == "Name is required."
    org = api.org()
    assert api.patch(f"/api/organizations/{org['id']}", json={"name": None}).status_code == 422


def test_unknown_id_and_bad_input(api: Api) -> None:
    missing = api.get("/api/organizations/999")
    assert missing.status_code == 404
    assert "doesn't exist" in missing.json()["detail"]
    assert api.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert api.delete("/api/organizations/999").status_code == 404
    assert api.get("/api/organizations/999/delete-impact").status_code == 404
    bad = api.post("/api/organizations", json={"name": "A", "website": "javascript:alert(1)"})
    assert bad.status_code == 422
    assert bad.json()["detail"] == "Websites must start with http:// or https://."
    assert api.post("/api/organizations", json={"name": "A", "colour": "red"}).status_code == 422


def test_counts_and_open_value(api: Api) -> None:
    org = api.org(name="Harbor Health")
    other = api.org(name="Other")
    api.contact(organization_id=org["id"])
    api.contact(organization_id=org["id"])
    api.contact(organization_id=other["id"])
    api.deal(organization_id=org["id"], value=1000, stage="new")
    api.deal(organization_id=org["id"], value=2500, stage="proposal")
    api.deal(organization_id=org["id"], value=9999, stage="won")
    api.deal(organization_id=org["id"], value=9999, stage="lost")
    listed = {o["name"]: o for o in api.get("/api/organizations").json()}
    assert listed["Harbor Health"]["contact_count"] == 2
    assert listed["Harbor Health"]["open_deal_count"] == 2
    assert listed["Harbor Health"]["open_value"] == 3500
    assert listed["Other"]["open_value"] == 0

    page = api.get(f"/api/organizations/{org['id']}").json()
    assert len(page["contacts"]) == 2
    assert len(page["deals"]) == 4
