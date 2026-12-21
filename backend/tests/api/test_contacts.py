from backend.tests.conftest import Api


def test_create_read_list_update_delete(api: Api) -> None:
    org = api.org(name="Vantage Finance")
    created = api.contact(
        name="Elena García",
        email="elena@vantage.example",
        phone="555-0100",
        job_title="CFO",
        organization_id=org["id"],
    )
    assert created["status"] == "lead"
    assert created["organization_name"] == "Vantage Finance"

    got = api.get(f"/api/contacts/{created['id']}").json()
    assert got["organization"] == {"id": org["id"], "name": "Vantage Finance"}
    assert got["deals"] == []

    assert len(api.get("/api/contacts").json()) == 1

    updated = api.patch(f"/api/contacts/{created['id']}", json={"status": "customer", "phone": ""}).json()
    assert updated["status"] == "customer"
    assert updated["phone"] is None
    assert updated["email"] == "elena@vantage.example"

    assert api.delete(f"/api/contacts/{created['id']}").status_code == 204
    assert api.get(f"/api/contacts/{created['id']}").status_code == 404


def test_only_name_is_required(api: Api) -> None:
    contact = api.contact(name="Solo")
    assert contact["organization_id"] is None
    got = api.get(f"/api/contacts/{contact['id']}").json()
    assert got["organization"] is None
    assert api.post("/api/contacts", json={"email": "a@b.co"}).status_code == 422


def test_bad_input(api: Api) -> None:
    bad_email = api.post("/api/contacts", json={"name": "A", "email": "nope"})
    assert bad_email.status_code == 422
    assert bad_email.json()["fields"]["email"].startswith("Enter an email")
    bad_status = api.post("/api/contacts", json={"name": "A", "status": "vip"})
    assert bad_status.status_code == 422
    bad_org = api.post("/api/contacts", json={"name": "A", "organization_id": 999})
    assert bad_org.status_code == 422
    assert "organization" in bad_org.json()["detail"]
    contact = api.contact()
    assert api.patch(f"/api/contacts/{contact['id']}", json={"organization_id": 999}).status_code == 422
    assert api.patch(f"/api/contacts/{contact['id']}", json={"status": None}).status_code == 422
    assert api.get("/api/contacts/999").status_code == 404


def test_every_status(api: Api) -> None:
    for status in ("lead", "qualified", "customer"):
        assert api.contact(name=status, status=status)["status"] == status


def test_status_never_changes_by_itself(api: Api) -> None:
    """R8: winning a deal doesn't make its contact a customer."""
    org = api.org()
    contact = api.contact(organization_id=org["id"], status="qualified")
    deal = api.deal(organization_id=org["id"], contact_id=contact["id"])
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    api.post(f"/api/deals/{deal['id']}/move", json={"stage": "lost"})
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "qualified"
    api.patch(f"/api/contacts/{contact['id']}", json={"name": "Renamed"})
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "qualified"


def test_contact_page_lists_their_deals(api: Api) -> None:
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    api.deal(organization_id=org["id"], contact_id=contact["id"], name="Theirs")
    api.deal(organization_id=org["id"], name="Not theirs")
    deals = api.get(f"/api/contacts/{contact['id']}").json()["deals"]
    assert [d["name"] for d in deals] == ["Theirs"]
