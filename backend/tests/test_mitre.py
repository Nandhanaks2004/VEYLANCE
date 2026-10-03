import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.services.mitre import mitre_service

client = TestClient(app)

def test_mitre_health(client, auth_headers):
    response = client.get("/api/mitre/health", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "loaded" in data

def test_mitre_version(client, auth_headers):
    response = client.get("/api/mitre/version", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "attack_version" in data

def test_mitre_search(client, auth_headers):
    response = client.get("/api/mitre/search?q=powershell", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    if data:
        assert data[0].get("name") is not None

def test_mitre_matrix(client, auth_headers):
    response = client.get("/api/mitre/matrix", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "matrix" in data
    matrix = data["matrix"]
    assert isinstance(matrix, list)
    if matrix:
        first_tactic = matrix[0]
        assert "attack_id" in first_tactic
        assert "name" in first_tactic
        assert "techniques" in first_tactic
        
def test_mitre_batch(client, auth_headers):
    response = client.post("/api/mitre/techniques/batch", json={"attack_ids": ["T1059", "T1110"]}, headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert isinstance(data["results"], list)
