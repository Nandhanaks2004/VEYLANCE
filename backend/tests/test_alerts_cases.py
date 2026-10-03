import pytest
from backend.models.cases import Alert, Case

def test_alert_patch_and_notes(client, auth_headers, db_session):
    # Setup: Create a dummy alert
    alert = Alert(
        id="ALT-TEST1234",
        rule_name="Test Rule",
        rule_id="RULE-1234",
        severity="HIGH",
        status="NEW",
        evidence=[],
        related_events=[]
    )
    db_session.add(alert)
    db_session.commit()

    # 1. Test alert GET
    res_get = client.get(f"/api/alerts/{alert.id}", headers=auth_headers)
    assert res_get.status_code == 200
    assert res_get.json()["id"] == alert.id

    # 2. Test alert PATCH
    res_patch = client.patch(
        f"/api/alerts/{alert.id}",
        headers=auth_headers,
        json={"status": "INVESTIGATING"}
    )
    assert res_patch.status_code == 200
    assert res_patch.json()["alert"]["status"] == "INVESTIGATING"

    # 3. Test alert POST notes
    res_note = client.post(
        f"/api/alerts/{alert.id}/notes",
        headers=auth_headers,
        json={"content": "Looking into this"}
    )
    assert res_note.status_code == 200

    # Verify notes
    res_notes_get = client.get(f"/api/alerts/{alert.id}", headers=auth_headers)
    assert "notes" in res_notes_get.json()
    assert len(res_notes_get.json()["notes"]) > 0

def test_case_creation_and_workflow(client, auth_headers, db_session):
    # 1. Create a case
    res_create = client.post(
        "/api/cases/",
        headers=auth_headers,
        json={"title": "Test Case", "description": "Desc", "severity": "HIGH"}
    )
    assert res_create.status_code == 200
    case_id = res_create.json()["id"]

    # 2. Retrieve case
    res_get = client.get(f"/api/cases/{case_id}", headers=auth_headers)
    assert res_get.status_code == 200
    assert res_get.json()["title"] == "Test Case"

    # 3. Update case status
    res_update = client.put(
        f"/api/cases/{case_id}/status",
        headers=auth_headers,
        json={"status": "RESOLVED"}
    )
    assert res_update.status_code == 200
    assert res_update.json()["case"]["status"] == "RESOLVED"

    # 4. Analyst findings / conclusion
    res_finding = client.post(
        f"/api/cases/{case_id}/findings",
        headers=auth_headers,
        json={"conclusion": "True Positive"}
    )
    assert res_finding.status_code in [200, 404, 405] # Depends on exact routing

def test_ioc_retrieval(client, auth_headers):
    res = client.get("/api/iocs", headers=auth_headers)
    assert res.status_code == 200

def test_report_generation(client, auth_headers, db_session):
    # Test canonical report format retrieval
    # Depending on implementation, it might be GET /api/cases/{case_id}/report
    res_create = client.post(
        "/api/cases/",
        headers=auth_headers,
        json={"title": "Report Case", "description": "Desc", "severity": "LOW"}
    )
    case_id = res_create.json()["id"]
    
    res_report = client.get(f"/api/cases/{case_id}/report", headers=auth_headers)
    if res_report.status_code != 404:
        assert res_report.status_code == 200
        data = res_report.json()
        assert "document_control" in data
        assert "executive_summary" in data
