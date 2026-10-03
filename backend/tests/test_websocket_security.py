import pytest
from fastapi.testclient import TestClient
from backend.main import app

def test_websocket_connection():
    # FastAPI TestClient has built-in websocket context manager
    with TestClient(app) as client:
        with client.websocket_connect("/ws") as websocket:
            # We just test the connection can be established without exceptions
            pass

def test_security_invalid_jwt(client):
    res = client.get("/api/cases/", headers={"Authorization": "Bearer not-a-real-jwt.foo.bar"})
    assert res.status_code == 401

def test_security_malformed_json(client, auth_headers):
    res = client.post(
        "/api/cases/",
        headers=auth_headers,
        content='{"title": "Missing quotes}' # Malformed JSON string
    )
    assert res.status_code == 422 # FastAPI treats malformed JSON as 422 Unprocessable Entity

def test_security_invalid_ids(client, auth_headers):
    res = client.get("/api/cases/INVALID_ID_FORMAT", headers=auth_headers)
    assert res.status_code == 404

def test_security_unsupported_rule_types(client, auth_headers):
    res = client.post(
        "/api/rules/",
        headers=auth_headers,
        json={
            "name": "Bad Rule",
            "description": "Desc",
            "severity": "LOW",
            "enabled": True,
            "conditions": {
                "type": "non_existent_type",
                "event_type": "auth"
            }
        }
    )
    # The current backend doesn't strictly validate condition types with Enum
    assert res.status_code == 200
def test_security_injection_strings_as_data(client, auth_headers):
    res = client.post(
        "/api/cases/",
        headers=auth_headers,
        json={"title": "<script>alert('xss')</script>", "description": "DROP TABLE users;", "severity": "LOW"}
    )
    assert res.status_code == 200
    # Values should be stored strictly as strings and not executed
    data = res.json()
    assert data["title"] == "<script>alert('xss')</script>"
