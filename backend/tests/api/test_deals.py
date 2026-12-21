from backend.tests.conftest import TODAY, Api


def test_create_read_list_update_delete(api: Api) -> None:
    org = api.org(name="Summit Manufacturing")
    contact = api.contact(organization_id=org["id"], name="Tom Okafor")
    deal = api.deal(
        name="ERP integration",
        organization_id=org["id"],
        contact_id=contact["id"],
        stage="proposal",
        value=120_000,
        close_date="2027-01-15",
    )
    assert deal["probability"] == 40
    assert deal["probability_manual"] is False
    assert deal["expected"] == 48_000
    assert deal["organization_name"] == "Summit Manufacturing"
    assert deal["contact_name"] == "Tom Okafor"
    assert deal["late"] is False

    assert api.get(f"/api/deals/{deal['id']}").json()["name"] == "ERP integration"
    assert len(api.get("/api/deals").json()) == 1

    updated = api.patch(f"/api/deals/{deal['id']}", json={"value": 100_000}).json()
    assert updated["value"] == 100_000
    assert updated["expected"] == 40_000

    assert api.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert api.get(f"/api/deals/{deal['id']}").status_code == 404


def test_required_fields_and_defaults(api: Api) -> None:
    org = api.org()
    assert api.post("/api/deals", json={"name": "x", "stage": "new"}).status_code == 422
    assert api.post("/api/deals", json={"organization_id": org["id"], "stage": "new"}).status_code == 422
    assert api.post("/api/deals", json={"name": "x", "organization_id": org["id"]}).status_code == 422
    deal = api.deal(organization_id=org["id"])
    assert deal["value"] == 0
    assert deal["contact_id"] is None
    assert deal["probability"] == 10


def test_bad_input(api: Api) -> None:
    org = api.org()
    base = {"name": "x", "organization_id": org["id"], "stage": "new"}
    assert api.post("/api/deals", json={**base, "value": -5}).status_code == 422
    assert api.post("/api/deals", json={**base, "value": 1_000_000_001}).status_code == 422
    assert api.post("/api/deals", json={**base, "probability": 101}).status_code == 422
    assert api.post("/api/deals", json={**base, "stage": "maybe"}).status_code == 422
    assert api.post("/api/deals", json={**base, "organization_id": 999}).status_code == 422
    assert api.post("/api/deals", json={**base, "close_date": "soon"}).status_code == 422
    deal = api.deal(organization_id=org["id"])
    for field in ("name", "organization_id", "stage", "value"):
        assert api.patch(f"/api/deals/{deal['id']}", json={field: None}).status_code == 422
    assert api.patch("/api/deals/999", json={"name": "x"}).status_code == 404


def test_probability_set_by_hand_is_kept_until_the_stage_changes(api: Api) -> None:
    deal = api.deal(stage="qualified", probability=35)
    assert deal["probability"] == 35 and deal["probability_manual"] is True
    deal = api.patch(f"/api/deals/{deal['id']}", json={"value": 5000}).json()
    assert deal["probability"] == 35
    deal = api.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert deal["probability"] == 40 and deal["probability_manual"] is False
    deal = api.patch(f"/api/deals/{deal['id']}", json={"probability": 55}).json()
    assert deal["probability"] == 55 and deal["probability_manual"] is True
    # Sending the same stage and probability back (a whole form) changes nothing.
    deal = api.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 55}).json()
    assert deal["probability"] == 55 and deal["probability_manual"] is True
    # Clearing it goes back to the stage's usual probability.
    deal = api.patch(f"/api/deals/{deal['id']}", json={"probability": None}).json()
    assert deal["probability"] == 40 and deal["probability_manual"] is False


def test_stage_change_through_patch(api: Api) -> None:
    """R1, R4 and R5."""
    deal = api.deal(stage="proposal", close_date="2027-02-01", probability=55)
    deal = api.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert deal["probability"] == 100
    assert deal["close_date"] == TODAY.isoformat()
    timeline = api.get(f"/api/deals/{deal['id']}/timeline").json()
    assert timeline[0]["type"] == "stage_change"
    assert timeline[0]["description"] == "Moved from Proposal to Won"
    assert (timeline[0]["from_stage"], timeline[0]["to_stage"]) == ("proposal", "won")

    deal = api.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert deal["close_date"] == TODAY.isoformat()  # kept on leaving Won
    assert deal["probability"] == 70
    assert len(api.get(f"/api/deals/{deal['id']}/timeline").json()) == 2

    # A close date sent with the move to Won is kept, since it was set by hand.
    deal = api.patch(f"/api/deals/{deal['id']}", json={"stage": "lost", "close_date": "2026-12-01"}).json()
    assert deal["close_date"] == "2026-12-01"


def test_late(api: Api) -> None:
    late = api.deal(stage="proposal", close_date="2026-12-20")
    due_today = api.deal(stage="proposal", close_date=TODAY.isoformat())
    won_old = api.deal(stage="won", close_date="2026-01-01")
    by_id = {d["id"]: d for d in api.get("/api/deals").json()}
    assert by_id[late["id"]]["late"] is True
    assert by_id[due_today["id"]]["late"] is False
    assert by_id[won_old["id"]]["late"] is False


def test_created_in_won_gets_todays_close_date(api: Api) -> None:
    assert api.deal(stage="won")["close_date"] == TODAY.isoformat()
    assert api.deal(stage="new")["close_date"] is None


def test_main_contact_must_belong_to_the_organization(api: Api) -> None:
    """R7."""
    org = api.org(name="A")
    other = api.org(name="B")
    theirs = api.contact(organization_id=org["id"])
    stranger = api.contact(organization_id=other["id"])
    nobody = api.contact()
    base = {"name": "x", "organization_id": org["id"], "stage": "new"}
    refused = api.post("/api/deals", json={**base, "contact_id": stranger["id"]})
    assert refused.status_code == 422
    assert refused.json()["detail"] == "The main contact must work at the deal's organization."
    assert api.post("/api/deals", json={**base, "contact_id": nobody["id"]}).status_code == 422
    assert api.post("/api/deals", json={**base, "contact_id": 999}).status_code == 422
    deal = api.deal(**base, contact_id=theirs["id"])
    assert api.patch(f"/api/deals/{deal['id']}", json={"contact_id": stranger["id"]}).status_code == 422
    assert api.patch(f"/api/deals/{deal['id']}", json={"contact_id": None}).json()["contact_id"] is None

    # Moving the deal to another organization drops a main contact who doesn't work there.
    deal = api.patch(f"/api/deals/{deal['id']}", json={"contact_id": theirs["id"]}).json()
    moved = api.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]}).json()
    assert moved["contact_id"] is None
    assert api.patch(f"/api/deals/{deal['id']}", json={"organization_id": 999}).status_code == 422
    both = api.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": org["id"], "contact_id": theirs["id"]}
    ).json()
    assert both["contact_id"] == theirs["id"]


def test_contact_moving_organization_keeps_existing_deals(api: Api) -> None:
    """Decision 8."""
    org = api.org(name="A")
    other = api.org(name="B")
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(organization_id=org["id"], contact_id=contact["id"])
    api.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]})
    assert api.get(f"/api/deals/{deal['id']}").json()["contact_id"] == contact["id"]
    assert api.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}).status_code == 200


def test_stages_endpoint(api: Api) -> None:
    stages = api.get("/api/stages").json()
    assert [(s["id"], s["probability"]) for s in stages] == [
        ("new", 10),
        ("qualified", 20),
        ("proposal", 40),
        ("negotiation", 70),
        ("won", 100),
        ("lost", 0),
    ]
