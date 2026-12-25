import pytest
from domain.events import printer_offline_event
from infrastructure.db.base import Base
from infrastructure.db.models.asset import Asset
from infrastructure.db.models.asset_edge import AssetEdge
from infrastructure.db.models.decision_record import DecisionRecord
from infrastructure.db.session import _import_models
from tests.integration.test_flagship_path import TestingSessionLocal, client, engine


def seed_graph() -> None:
    _import_models()
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        db.query(AssetEdge).delete()
        db.query(Asset).delete()
        db.flush()

        printer = Asset(
            asset_name="PRINTSRV01",
            asset_type="print_server",
            site_id="Plant-C",
            criticality="high",
            owner_team="IT",
            dependency_json={"asset_id": "printer.printsrv01"},
        )
        zebra = Asset(
            asset_name="Zebra Labeling",
            asset_type="service",
            site_id="Plant-C",
            criticality="critical",
            owner_team="Operations",
            dependency_json={"asset_id": "service.zebra_labeling"},
        )
        production = Asset(
            asset_name="Main Production Line",
            asset_type="production_line",
            site_id="Plant-C",
            criticality="critical",
            owner_team="Production",
            dependency_json={"asset_id": "line.main_production"},
        )
        shipping = Asset(
            asset_name="Shipping Label Workflow",
            asset_type="business_process",
            site_id="Plant-C",
            criticality="high",
            owner_team="Shipping",
            dependency_json={"asset_id": "process.shipping_labels"},
        )
        db.add_all([printer, zebra, production, shipping])
        db.flush()

        db.add_all(
            [
                AssetEdge(
                    from_asset_id=printer.id,
                    to_asset_id=zebra.id,
                    relationship="supports",
                    weight=5,
                    metadata_json={},
                ),
                AssetEdge(
                    from_asset_id=zebra.id,
                    to_asset_id=production.id,
                    relationship="supports",
                    weight=5,
                    metadata_json={},
                ),
                AssetEdge(
                    from_asset_id=zebra.id,
                    to_asset_id=shipping.id,
                    relationship="supports",
                    weight=4,
                    metadata_json={},
                ),
            ]
        )
        db.commit()
    finally:
        db.close()


def test_graph_aware_replay_is_deterministic():
    seed_graph()
    payload = printer_offline_event().model_dump(mode="json")

    create_response = client.post("/api/decisions/evaluate", json=payload)
    assert create_response.status_code == 200
    decision_id = create_response.json()["id"]

    approve_response = client.post(
        f"/api/decisions/{decision_id}/approve", json={"note": "Operator approved"}
    )
    assert approve_response.status_code == 200

    replay_response = client.post(f"/api/decisions/{decision_id}/replay")
    assert replay_response.status_code == 200
    replay_payload = replay_response.json()
    assert replay_payload["determinism"] is True
    assert replay_payload["stored_replay_hash"] == replay_payload["replayed_hash"]
    assert replay_payload["changed_fields"] == []


@pytest.mark.parametrize(
    "field,value",
    [
        ("priority_score", 0.01),
        ("risk_level", "low"),
        ("root_cause_hypothesis", "nothing_wrong"),
        ("requires_human_review", 0),
    ],
)
def test_replay_fails_when_the_recorded_decision_is_not_reproduced(field, value):
    seed_graph()
    payload = printer_offline_event().model_dump(mode="json")
    decision_id = client.post("/api/decisions/evaluate", json=payload).json()["id"]
    db = TestingSessionLocal()
    try:
        record = db.get(DecisionRecord, decision_id)
        assert getattr(record, field) != value
        setattr(record, field, value)
        db.commit()
    finally:
        db.close()

    replay = client.post(f"/api/decisions/{decision_id}/replay").json()
    # The event did not change, so its hash still matches. The decision does not.
    assert replay["stored_replay_hash"] == replay["replayed_hash"]
    assert replay["changed_fields"] == [field]
    assert replay["determinism"] is False


def test_replay_names_an_impact_list_that_changed_without_moving_a_score():
    seed_graph()
    payload = printer_offline_event().model_dump(mode="json")
    decision_id = client.post("/api/decisions/evaluate", json=payload).json()["id"]
    db = TestingSessionLocal()
    try:
        shipping = db.query(Asset).filter_by(asset_name="Shipping Label Workflow").one()
        shipping.asset_name = "Pallet Scanner"
        db.commit()
    finally:
        db.close()

    replay = client.post(f"/api/decisions/{decision_id}/replay").json()
    assert replay["stored_replay_hash"] == replay["replayed_hash"]
    assert replay["changed_fields"] == ["impacted_assets"]
    assert replay["determinism"] is False


def test_replay_does_not_confirm_an_impact_list_that_was_never_recorded():
    seed_graph()
    payload = printer_offline_event().model_dump(mode="json")
    decision_id = client.post("/api/decisions/evaluate", json=payload).json()["id"]
    db = TestingSessionLocal()
    try:
        db.get(DecisionRecord, decision_id).explanation_json = None
        db.commit()
    finally:
        db.close()

    replay = client.post(f"/api/decisions/{decision_id}/replay").json()
    assert replay["changed_fields"] == ["impacted_assets"]
    assert replay["determinism"] is False
