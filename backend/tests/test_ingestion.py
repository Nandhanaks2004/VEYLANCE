import pytest
import datetime
from backend.models.events import NormalizedEvent as Event

def test_api_event_ingestion(client, auth_headers, db_session):
    payload = {
        "EventID": "4624",
        "Channel": "Security",
        "Computer": "Test-PC",
        "TimeCreated": "2026-09-30T10:00:00Z",
        "Properties": []
    }
    
    response = client.post(
        "/api/events/ingest?source=json",
        headers=auth_headers,
        json=payload
    )
    assert response.status_code == 200
    
    db_session.rollback()
    event = db_session.query(Event).filter(Event.event_id == "4624").first()
    assert event is not None
    assert event.source == "json"

def test_synthetic_event_ingestion(client, auth_headers, db_session):
    payload = {
        "scenario": "A"
    }
    response = client.post("/api/scenarios/inject", json=payload, headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["stats"]["parsed"] > 0
    
    db_session.rollback()
    events = db_session.query(Event).filter(Event.source == "json").all()
    assert len(events) > 0

def test_uploaded_event_ingestion(client, auth_headers, db_session):
    import io
    content = b"""[{"EventID": "1111", "TimeCreated": "2026-09-30T10:00:00Z", "Channel": "Application"}]"""
    file_obj = io.BytesIO(content)
    
    response = client.post(
        "/api/events/upload",
        headers=auth_headers,
        files={"file": ("test.json", file_obj, "application/json")}
    )
    assert response.status_code == 200
    assert response.json()["stats"]["parsed"] == 1
    db_session.rollback()
    event = db_session.query(Event).filter(Event.event_id == "1111").first()
    assert event is not None
    assert event.source == "json"

def test_normalization_required_fields(client, auth_headers, db_session):
    payload = {
        "EventID": "1234",
        "Channel": "System",
        "Computer": "NORM-PC",
        "TimeCreated": "2026-09-30T10:00:00Z",
        "Properties": [{"Value": "admin"}]
    }
    
    client.post(
        "/api/events/ingest?source=json",
        headers=auth_headers,
        json=payload
    )
    db_session.rollback()
    event = db_session.query(Event).filter(Event.event_id == "1234").first()
    assert event is not None
    assert event.event_type == "1234"
    assert event.timestamp is not None
    assert isinstance(event.timestamp, datetime.datetime)

def test_malformed_event_handling(client, auth_headers):
    payload = {
        "NotAnEvent": "1234"
    }
    
    response = client.post(
        "/api/events/ingest",
        headers=auth_headers,
        json=payload
    )
    assert response.status_code == 200
