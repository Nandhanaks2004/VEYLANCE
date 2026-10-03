def _new_case(client, auth_headers, title):
    res = client.post(
        "/api/cases/",
        headers=auth_headers,
        json={"title": title, "description": "Desc", "severity": "HIGH"},
    )
    assert res.status_code == 200
    return res.json()["id"]


def test_impact_record_persist_and_report(client, auth_headers, db_session):
    case_id = _new_case(client, auth_headers, "Impact Persistence Case")

    # Fresh case: default assessment state must be preserved, not invented
    res_get = client.get(f"/api/cases/{case_id}", headers=auth_headers)
    assert res_get.status_code == 200
    body = res_get.json()
    assert body["security_impact"] == "Not Yet Determined"
    assert body["operational_impact"] == "Not Yet Determined"
    assert body["data_impact"] == "Not Yet Determined"

    # Record the assessment (case API path)
    res_put = client.put(
        f"/api/cases/{case_id}",
        headers=auth_headers,
        json={
            "security_impact": "HIGH",
            "operational_impact": "MEDIUM",
            "data_impact": "NOT OBSERVED",
        },
    )
    assert res_put.status_code == 200

    # Persistence: values survive a fresh read
    res_get2 = client.get(f"/api/cases/{case_id}", headers=auth_headers)
    assert res_get2.status_code == 200
    body2 = res_get2.json()
    assert body2["security_impact"] == "HIGH"
    assert body2["operational_impact"] == "MEDIUM"
    assert body2["data_impact"] == "NOT OBSERVED"

    # Canonical report carries the recorded values
    res_report = client.get(f"/api/cases/{case_id}/report", headers=auth_headers)
    assert res_report.status_code == 200
    ia = res_report.json()["impact_assessment"]
    assert ia["security_impact"] == "HIGH"
    assert ia["operational_impact"] == "MEDIUM"
    assert ia["data_impact"] == "NOT OBSERVED"

    # PDF export renders without error
    res_pdf = client.get(f"/api/cases/{case_id}/report/pdf", headers=auth_headers)
    assert res_pdf.status_code == 200
    assert res_pdf.content[:4] == b"%PDF"

    # Partial update must not clobber the untouched assessment fields
    res_partial = client.put(
        f"/api/cases/{case_id}",
        headers=auth_headers,
        json={"security_impact": "LOW"},
    )
    assert res_partial.status_code == 200
    res_get3 = client.get(f"/api/cases/{case_id}", headers=auth_headers)
    body3 = res_get3.json()
    assert body3["security_impact"] == "LOW"
    assert body3["operational_impact"] == "MEDIUM"
    assert body3["data_impact"] == "NOT OBSERVED"


def test_impact_untouched_case_stays_not_yet_determined(client, auth_headers, db_session):
    case_id = _new_case(client, auth_headers, "Untouched Impact Case")

    res_report = client.get(f"/api/cases/{case_id}/report", headers=auth_headers)
    assert res_report.status_code == 200
    ia = res_report.json()["impact_assessment"]
    assert ia["security_impact"] == "Not Yet Determined"
    assert ia["operational_impact"] == "Not Yet Determined"
    assert ia["data_impact"] == "Not Yet Determined"
