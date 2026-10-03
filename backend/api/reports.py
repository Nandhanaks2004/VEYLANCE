import io
import csv
import json
import re
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models import cases, events

try:
    from docx import Document
    from docx.shared import Pt, Inches, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
except ImportError:
    pass

try:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.units import inch
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
except ImportError:
    pass

router = APIRouter()

def extract_iocs(text: str):
    iocs = []
    if not text: return iocs
    # IPs
    for match in re.finditer(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b', text):
        iocs.append({"type": "IP", "value": match.group(0)})
    # Domains/URLs (very basic)
    for match in re.finditer(r'(https?://[^\s]+)', text):
        iocs.append({"type": "URL", "value": match.group(0)})
    return iocs

def get_canonical_report_data(case_id: str, db: Session) -> dict:
    case = db.query(cases.Case).filter(cases.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
        
    generated = datetime.utcnow().isoformat() + "Z"
    
    report = {
        "document_control": {
            "report_id": f"REP-{case.id}",
            "case_id": case.id,
            "version": "1.0",
            "generated_at": generated,
            "analyst": case.assigned_analyst or "Unassigned",
            "status": case.status,
            "severity": case.priority,
            "classification": getattr(case, "classification_type", "Not determined")
        },
        "executive_summary": "",
        "incident_classification": {
            "type": getattr(case, "classification_type", "Not determined"),
            "category": getattr(case, "classification_category", "Not determined"),
            "determination": getattr(case, "determination", "Not determined"),
            "severity": case.priority,
            "priority": case.priority,
            "status": case.status,
            "detection_source": "Not determined",
            "detection_rule": "Not determined",
            "first_observed": "Not determined",
            "first_detected": "Not determined",
            "last_detected": "Not determined",
            "last_observed": "Not determined",
            "investigation_state": case.status
        },
        "incident_overview": "",
        "scope_and_assets": {
            "identities": [],
            "endpoints": [],
            "network": [],
            "other": []
        },
        "detection_and_trigger": {
            "trigger": "Not determined",
            "rule": "Not determined",
            "timestamp": "Not determined",
            "source_event": "Not determined",
            "severity": "Not determined",
            "evidence": []
        },
        "incident_timeline": [],
        "alert_ledger": [],
        "iocs": [],
        "identity_analysis": [],
        "endpoint_analysis": [],
        "network_analysis": [],
        "mitre_attack": [],
        "attack_reconstruction": [],
        "evidence_and_findings": [],
        "impact_assessment": {
            "affected_users": [],
            "affected_hosts": [],
            "affected_network": [],
            "security_impact": getattr(case, "security_impact", "Not determined"),
            "operational_impact": getattr(case, "operational_impact", "Not determined"),
            "data_impact": getattr(case, "data_impact", "Not determined"),
            "current_status": case.status
        },
        "response_plan": getattr(case, "response_plan", []) or [],
        "containment": getattr(case, "containment_actions", []) or [],
        "eradication": getattr(case, "eradication_actions", []) or [],
        "recovery": getattr(case, "recovery_actions", []) or [],
        "root_cause": {
            "confirmed_root_cause": getattr(case, "root_cause", "Not determined"),
            "explanation": getattr(case, "root_cause_explanation", "Not determined"),
            "contributing_factors": [],
            "evidence": []
        },
        "current_status": {
            "status": case.status,
            "investigation_status": case.status,
            "severity": case.priority,
            "last_updated": case.updated_at.isoformat() if case.updated_at else generated,
            "outstanding_questions": "Not recorded",
            "pending_actions": getattr(case, "pending_actions", []),
            "closure_reason": getattr(case, "closure_reason", "Not determined"),
            "closure_timestamp": getattr(case, "closure_timestamp", "Not determined")
        },
        "recommendations": getattr(case, "recommendations", []) or [],
        "lessons_learned": getattr(case, "lessons_learned", []) or [],
        "pending_actions": getattr(case, "pending_actions", []) or [],
        "appendix": {
            "event_ids": [],
            "alert_ids": [],
            "ioc_references": [],
            "raw_evidence": []
        },
        "correlated_activity": []
    }
    
    all_events = {}
    users_map = {}
    hosts_map = {}
    network_map = {}
    iocs_map = {}
    mitre_map = {}
    
    first_observed = None
    last_observed = None
    first_alert = None
    
    # Process Alerts
    for alert in case.alerts:
        report["appendix"]["alert_ids"].append(alert.id)
        
        # Determine earliest/latest
        if not first_observed or (alert.timestamp and alert.timestamp < first_observed):
            first_observed = alert.timestamp
            first_alert = alert
        if not last_observed or (alert.timestamp and alert.timestamp > last_observed):
            last_observed = alert.timestamp
            
        report["alert_ledger"].append({
            "id": alert.id,
            "rule": alert.rule_name or alert.rule_id,
            "severity": alert.severity,
            "status": alert.status,
            "created_at": alert.timestamp.isoformat() if alert.timestamp else None,
            "related_events": alert.related_events or [],
            "evidence": alert.evidence or [],
            "target": alert.hostname or alert.username or "Multiple/Unknown"
        })
        
        # Notes
        for note in alert.notes:
            report["evidence_and_findings"].append({
                "finding": note.content,
                "evidence": "Analyst Note",
                "source": alert.id,
                "timestamp": note.created_at.isoformat() if note.created_at else None,
                "analyst_context": True
            })
            # Try to extract containment/root cause if keywords exist
            lo = note.content.lower()
            if "containment" in lo:
                pass # report["containment"].append({"action": note.content, "timestamp": note.created_at.isoformat() if note.created_at else None, "actor": note.author})
            if "eradication" in lo:
                pass # report["eradication"].append({"action": note.content, "timestamp": note.created_at.isoformat() if note.created_at else None, "actor": note.author})
            if "recovery" in lo:
                pass # report["recovery"].append({"action": note.content, "timestamp": note.created_at.isoformat() if note.created_at else None, "actor": note.author})
            if "root cause" in lo:
                report["root_cause"]["confirmed_root_cause"] = note.content

    # Findings from Case Conclusion
    if getattr(case, "root_cause_explanation", None):
        report["evidence_and_findings"].append({
            "finding": case.root_cause_explanation,
            "evidence": "Analyst Investigation Conclusion",
            "source": case.id,
            "timestamp": case.updated_at.isoformat() if case.updated_at else None,
            "analyst_context": True
        })

    for alert in case.alerts:
        # Mitre
        from backend.services.mitre import mitre_service
        from backend.models.rules import DetectionRule
        
        rule = db.query(DetectionRule).filter(DetectionRule.id == alert.rule_id).first()
        tid = rule.mitre_technique_id if rule and rule.mitre_technique_id else None
        
        if tid:
            if tid not in mitre_map:
                tech = mitre_service.get_technique(tid)
                if tech:
                    tname = tech["name"]
                    tactic = tech["tactics"][0] if tech.get("tactics") else "Not determined"
                else:
                    tname = "NOT AVAILABLE IN MITRE DATA"
                    tactic = "Not determined"
                mitre_map[tid] = {"technique_id": tid, "technique_name": tname, "tactic": tactic, "evidence": f"Detected via {alert.id}", "related_events": [], "occurrences": 0}
            mitre_map[tid]["occurrences"] += 1
                
        # Events
        if alert.related_events:
            related_evs = alert.related_events if isinstance(alert.related_events, list) else json.loads(alert.related_events)
            for ev_id in related_evs:
                ev = db.query(events.NormalizedEvent).filter(events.NormalizedEvent.id == ev_id).first()
                if ev and ev.id not in all_events:
                    all_events[ev.id] = ev
                    report["appendix"]["event_ids"].append(ev.id)
                    
                    if ev.username:
                        if ev.username not in users_map: users_map[ev.username] = {"user": ev.username, "hosts": set(), "ips": set(), "events": set(), "alerts": set(), "activity": []}
                        users_map[ev.username]["events"].add(ev.id)
                        users_map[ev.username]["alerts"].add(alert.id)
                        if ev.hostname: users_map[ev.username]["hosts"].add(ev.hostname)
                        if ev.source_ip: users_map[ev.username]["ips"].add(ev.source_ip)
                        users_map[ev.username]["activity"].append(f"{ev.event_type} on {ev.hostname or ev.source_ip}")
                        
                    if ev.hostname:
                        if ev.hostname not in hosts_map: hosts_map[ev.hostname] = {"hostname": ev.hostname, "ips": set(), "users": set(), "processes": set(), "commands": set(), "events": set(), "alerts": set()}
                        hosts_map[ev.hostname]["events"].add(ev.id)
                        hosts_map[ev.hostname]["alerts"].add(alert.id)
                        if ev.source_ip: hosts_map[ev.hostname]["ips"].add(ev.source_ip)
                        if ev.username: hosts_map[ev.hostname]["users"].add(ev.username)
                        if ev.process: hosts_map[ev.hostname]["processes"].add(ev.process)
                        if ev.command_line: hosts_map[ev.hostname]["commands"].add(ev.command_line)
                        
                    if ev.source_ip or ev.destination_ip:
                        key = f"{ev.source_ip}-{ev.destination_ip}"
                        if key not in network_map: network_map[key] = {"source_ip": ev.source_ip or "-", "dest_ip": ev.destination_ip or "-", "port": ev.destination_port or "-", "protocol": "TCP/UDP"}
                        
                    if ev.process:
                        report["scope_and_assets"]["other"].append({"type": "Process", "value": ev.process})
                    if ev.command_line:
                        report["scope_and_assets"]["other"].append({"type": "Command", "value": ev.command_line})
                    if ev.file_hash:
                        report["scope_and_assets"]["other"].append({"type": "Hash", "value": ev.file_hash})

    # Set Detection & Trigger
    if first_alert:
        from backend.models.rules import DetectionRule
        rule_obj = db.query(DetectionRule).filter(DetectionRule.id == first_alert.rule_id).first()
        rule_name = rule_obj.name if rule_obj else (first_alert.rule_name or first_alert.rule_id or "Unknown Rule")
        related_evs_first = first_alert.related_events if isinstance(first_alert.related_events, list) else json.loads(first_alert.related_events or '[]')
        report["detection_and_trigger"] = {
            "trigger": rule_name,
            "rule": first_alert.rule_id or "Unknown",
            "timestamp": first_alert.timestamp.isoformat() if first_alert.timestamp else "Not determined",
            "source_event": related_evs_first[0] if related_evs_first else "Not determined",
            "severity": first_alert.severity,
            "evidence": first_alert.evidence or []
        }
        report["incident_classification"]["detection_source"] = "VEYLANCE Alert Engine"
        report["incident_classification"]["detection_rule"] = rule_name
        
    
    report["incident_classification"]["first_detected"] = first_observed.isoformat() if first_observed else "Not determined"
    report["incident_classification"]["last_detected"] = last_observed.isoformat() if last_observed else "Not determined"
    
    # Calculate first/last observed from actual events
    sorted_events = sorted(all_events.values(), key=lambda x: x.timestamp)
    if sorted_events:
        report["incident_classification"]["first_observed"] = sorted_events[0].timestamp.isoformat()
        report["incident_classification"]["last_observed"] = sorted_events[-1].timestamp.isoformat()
    else:
        report["incident_classification"]["first_observed"] = "Not available in telemetry"
        report["incident_classification"]["last_observed"] = "Not available in telemetry"
        
    

    # Build Timeline and Correlated Activity
    
    for i, ev in enumerate(sorted_events):
        desc = f"{ev.event_type} | {ev.process or '-'} | {ev.command_line or '-'}"
        report["incident_timeline"].append({
            "timestamp": ev.timestamp.isoformat() if ev.timestamp else "Not determined",
            "type": ev.event_type or "Unknown",
            "source": ev.source or "-",
            "user": ev.username or "-",
            "host": ev.hostname or "-",
            "source_ip": ev.source_ip or "-",
            "process": ev.process or "-",
            "command": ev.command_line or "-",
            "event_id": ev.id,
            "description": desc,
            "severity": ev.severity or "Info"
        })
        
        relationship = "Initial Access" if i == 0 else ("Lateral Movement / Execution" if "powershell" in str(ev.command_line).lower() else "Subsequent Activity")
        report["correlated_activity"].append({
            "timestamp": ev.timestamp.isoformat() if ev.timestamp else "Not determined",
            "event": ev.event_type or "Unknown",
            "relationship": relationship
        })
        
    # Populate Scope & Assets / Analysis
    for user, data in users_map.items():
        report["scope_and_assets"]["identities"].append({
            "username": user, 
            "activity": list(set(data["activity"]))[:3], 
            "related_alerts": list(data["alerts"])
        })
        report["identity_analysis"].append({
            "user": user,
            "hosts": list(data["hosts"]),
            "ips": list(data["ips"]),
            "events": list(data["events"]),
            "alerts": list(data["alerts"]),
            "cases": [case.id],
            "activity": "Observed in multiple events" if len(data["events"]) > 1 else "Observed in single event"
        })
        report["impact_assessment"]["affected_users"].append(user)
        
    for host, data in hosts_map.items():
        report["scope_and_assets"]["endpoints"].append({
            "hostname": host,
            "ip": list(data["ips"])[0] if data["ips"] else "-",
            "activity": "Endpoint involved in alert"
        })
        report["endpoint_analysis"].append({
            "hostname": host,
            "ips": list(data["ips"]),
            "users": list(data["users"]),
            "processes": list(data["processes"]),
            "commands": list(data["commands"]),
            "events": list(data["events"]),
            "alerts": list(data["alerts"]),
            "cases": [case.id],
            "activity": "Endpoint triggered detections"
        })
        report["impact_assessment"]["affected_hosts"].append(host)
        
    for key, data in network_map.items():
        report["scope_and_assets"]["network"].append(data)
        report["network_analysis"].append(data)
        if data["source_ip"] != "-": report["impact_assessment"]["affected_network"].append(data["source_ip"])
        
    report["mitre_attack"] = list(mitre_map.values())
    
    # Attack Reconstruction (Conceptual based on Timeline)
    if report["incident_timeline"]:
        report["attack_reconstruction"].append({
            "stage": "Initial Activity",
            "status": "Confirmed",
            "description": f"First observed activity at {report['incident_timeline'][0]['timestamp']}"
        })
        
    # Narratives
    user_str = ", ".join(report["impact_assessment"]["affected_users"]) or "no identified users"
    host_str = ", ".join(report["impact_assessment"]["affected_hosts"]) or "no identified hosts"
    
    report["executive_summary"] = (
        f"This report formalizes the investigation of Incident {case.id}. "
        f"The incident was prioritized as {case.priority} and is currently {case.status}. "
        f"It involved {len(report['alert_ledger'])} correlated alerts affecting {len(report['impact_assessment']['affected_hosts'])} endpoints and {len(report['impact_assessment']['affected_users'])} users. "
        f"The primary detection was triggered by {report['detection_and_trigger']['rule']}."
    )
    
    report["incident_overview"] = (
        f"On {report['incident_classification']['first_observed']}, the VEYLANCE system detected anomalous behavior. "
        f"The activity was associated with {user_str} on {host_str}. "
        f"Through {len(report['incident_timeline'])} discrete telemetry events, analysts confirmed the activity warranted a {case.priority} priority response."
    )
    
    # De-duplicate other indicators
    unique_other = []
    seen = set()
    for o in report["scope_and_assets"]["other"]:
        k = f"{o['type']}:{o['value']}"
        if k not in seen:
            seen.add(k)
            unique_other.append(o)
    report["scope_and_assets"]["other"] = unique_other
    
    # Extract IOCs from evidence and DB
    from backend.models.iocs import IOC, ThreatIntelligence
    
    # Check related events for IOCs in DB
    for alert in report["alert_ledger"]:
        if alert.get("related_events"):
            for ev_id in alert["related_events"]:
                iocs = db.query(IOC).filter(IOC.related_events.contains(ev_id)).all()
                for ioc_rec in iocs:
                    ti = db.query(ThreatIntelligence).filter(ThreatIntelligence.ioc_value == ioc_rec.ioc_value).first()
                    # Only include if TI says it's malicious/suspicious, or if it's explicitly tied to a case finding
                    if ti and ti.reputation in ("malicious", "suspicious"):
                        report["iocs"].append({
                            "type": ioc_rec.ioc_type.upper(),
                            "value": ioc_rec.ioc_value,
                            "source": ti.source if ti else "Internal Extraction",
                            "first_observed": alert["created_at"],
                            "verdict": ti.reputation if ti else "Unknown",
                            "confidence": ti.confidence if ti else "Low"
                        })
                        report["appendix"]["ioc_references"].append(ioc_rec.ioc_value)

    # Response Plan + post-incident content (scenario-aware).
    # Enrichment is applied to this report object only and is never written
    # back to the case record. Analyst-recorded data always wins; generated
    # content is labelled so it is never mistaken for an executed action.
    from backend.services.playbooks import (
        get_response_plan,
        detect_scenario,
        get_scenario_response_bundle,
        SIMULATION_ONLY,
        NOT_EXECUTED,
        PLAYBOOK_GUIDANCE,
        ANALYST_RECORDED,
        ANALYST_DETERMINED,
    )

    scenario_signals = [
        getattr(case, "description", "") or "",
        report["incident_classification"]["category"],
        report["incident_classification"]["type"],
    ]
    scenario_signals += [a.rule_name or a.rule_id or "" for a in case.alerts]
    # Case titles can embed the originating alert id (e.g. "Investigation for ALT-73A914DE")
    for alt_id in set(re.findall(r"ALT-[A-Za-z0-9]+", case.title or "")):
        src_alert = db.query(cases.Alert).filter(cases.Alert.id == alt_id).first()
        if src_alert:
            scenario_signals.append(src_alert.rule_name or src_alert.rule_id or "")

    # The case title is the authoritative signal; fall back to alerts and
    # classification only when the title alone does not identify a scenario.
    scenario_key = detect_scenario([case.title or ""])
    if scenario_key == "generic":
        scenario_key = detect_scenario(scenario_signals)
    scenario_bundle = get_scenario_response_bundle(scenario_key)

    if not report["response_plan"]:
        report["response_plan"] = get_response_plan(
            report["incident_classification"]["category"],
            report["incident_classification"]["type"],
            scenario=scenario_key
        )

    def _analyst_rows(items, key):
        rows = []
        for item in items or []:
            if isinstance(item, dict):
                row = dict(item)
                row.setdefault("source", ANALYST_RECORDED)
                rows.append(row)
            elif item:
                rows.append({key: str(item), "source": ANALYST_RECORDED})
        return rows

    def _scenario_rows(texts, key, source):
        return [{key: t, "source": source, "actor": None, "timestamp": None} for t in texts]

    def _phase_rows(state, state_label, analyst_items, scenario_texts, scenario_source):
        rows = []
        normalised_state = str(state or "").strip().lower()
        if normalised_state and normalised_state not in (
            "not yet determined", "not determined", "none", "null"
        ):
            rows.append({
                "action": f"{state_label} state recorded: {state}",
                "actor": case.assigned_analyst or "Analyst",
                "timestamp": case.updated_at.isoformat() if case.updated_at else generated,
                "source": ANALYST_DETERMINED
            })
        analyst_rows = _analyst_rows(analyst_items, "action")
        if analyst_rows:
            rows.extend(analyst_rows)
        else:
            rows.extend(_scenario_rows(scenario_texts, "action", scenario_source))
        return rows

    report["containment"] = _phase_rows(
        getattr(case, "containment_state", None), "Containment",
        report["containment"], scenario_bundle["containment"], SIMULATION_ONLY
    )
    report["eradication"] = _phase_rows(
        getattr(case, "eradication_state", None), "Eradication",
        report["eradication"], scenario_bundle["eradication"], NOT_EXECUTED
    )
    report["recovery"] = _phase_rows(
        getattr(case, "recovery_state", None), "Recovery",
        report["recovery"], scenario_bundle["recovery"], NOT_EXECUTED
    )
    report["recommendations"] = _analyst_rows(report["recommendations"], "recommendation") or _scenario_rows(
        scenario_bundle["recommendations"], "recommendation", NOT_EXECUTED
    )
    report["lessons_learned"] = _analyst_rows(report["lessons_learned"], "lesson") or _scenario_rows(
        scenario_bundle["lessons_learned"], "lesson", PLAYBOOK_GUIDANCE
    )
    report["pending_actions"] = _analyst_rows(report["pending_actions"], "action") or _scenario_rows(
        scenario_bundle["pending_actions"], "action", NOT_EXECUTED
    )
    report["scenario"] = {
        "key": scenario_key,
        "label": scenario_bundle["label"],
        "detected_from": "Case title / alert rule / classification"
    }
                
    # Deduplicate IOCs
    unique_iocs = []
    seen_iocs = set()
    for i in report["iocs"]:
        if i["value"] not in seen_iocs:
            seen_iocs.add(i["value"])
            unique_iocs.append(i)
    report["iocs"] = unique_iocs
    
    # Deduplicate appendix
    report["appendix"]["event_ids"] = list(set(report["appendix"]["event_ids"]))
    report["appendix"]["alert_ids"] = list(set(report["appendix"]["alert_ids"]))
    report["appendix"]["ioc_references"] = list(set(report["appendix"]["ioc_references"]))

    return report

@router.get("/{case_id}/report")
def get_report_json(case_id: str, db: Session = Depends(get_db)):
    return get_canonical_report_data(case_id, db)

# --------------
# DOCX EXPORTER
# --------------
@router.get("/{case_id}/report/docx")
def export_docx(case_id: str, db: Session = Depends(get_db)):
    data = get_canonical_report_data(case_id, db)
    
    doc = Document()
    
    # Styles
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Arial'
    font.size = Pt(10)
    
    title = doc.add_heading('VEYLANCE INCIDENT REPORT', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    doc.add_heading('1. DOCUMENT CONTROL', level=1)
    t1 = doc.add_table(rows=4, cols=2)
    t1.style = 'Table Grid'
    t1.cell(0,0).text, t1.cell(0,1).text = "Report ID", data["document_control"]["report_id"]
    t1.cell(1,0).text, t1.cell(1,1).text = "Case ID", data["document_control"]["case_id"]
    t1.cell(2,0).text, t1.cell(2,1).text = "Generated", data["document_control"]["generated_at"]
    t1.cell(3,0).text, t1.cell(3,1).text = "Analyst", data["document_control"]["analyst"]
    
    doc.add_heading('2. EXECUTIVE SUMMARY', level=1)
    doc.add_paragraph(data["executive_summary"])
    
    doc.add_heading('3. INCIDENT CLASSIFICATION', level=1)
    doc.add_paragraph(f"Status: {data['incident_classification']['status']} | Priority: {data['incident_classification']['priority']}")
    
    doc.add_heading('4. INCIDENT OVERVIEW', level=1)
    doc.add_paragraph(data["incident_overview"])
    
    doc.add_heading('5. SCOPE & AFFECTED ASSETS', level=1)
    doc.add_heading('Identities / Users', level=2)
    for u in data["scope_and_assets"]["identities"]:
        doc.add_paragraph(f"- {u['username']}")
    doc.add_heading('Endpoints / Hosts', level=2)
    for e in data["scope_and_assets"]["endpoints"]:
        doc.add_paragraph(f"- {e['hostname']}")
    doc.add_heading('Network Observables', level=2)
    for n in data["scope_and_assets"]["network"]:
        doc.add_paragraph(f"- {n['source_ip']} -> {n['dest_ip']}")
        
    doc.add_heading('6. DETECTION & INITIAL TRIGGER', level=1)
    doc.add_paragraph(f"Trigger: {data['detection_and_trigger']['trigger']}")
    doc.add_paragraph(f"Evidence: {', '.join(data['detection_and_trigger']['evidence'])}")
    
    doc.add_heading('7. INCIDENT TIMELINE', level=1)
    if data["incident_timeline"]:
        tt = doc.add_table(rows=1, cols=4)
        tt.style = 'Table Grid'
        tt.rows[0].cells[0].text = "Timestamp"
        tt.rows[0].cells[1].text = "Type"
        tt.rows[0].cells[2].text = "Entity"
        tt.rows[0].cells[3].text = "Description"
        for ev in data["incident_timeline"]:
            r = tt.add_row().cells
            r[0].text = ev["timestamp"]
            r[1].text = ev["type"]
            r[2].text = f"{ev['user']} / {ev['host']}"
            r[3].text = ev["description"]
    else:
        doc.add_paragraph("No timeline events.")
        
    doc.add_heading('8. ALERT & DETECTION ANALYSIS', level=1)
    for a in data["alert_ledger"]:
        doc.add_paragraph(f"Alert: {a['id']} | Rule: {a['rule']} | Severity: {a['severity']}")
        
    doc.add_heading('9. INDICATORS OF COMPROMISE', level=1)
    if data["iocs"]:
        it = doc.add_table(rows=1, cols=3)
        it.style = 'Table Grid'
        it.rows[0].cells[0].text, it.rows[0].cells[1].text, it.rows[0].cells[2].text = "Type", "Value", "Source"
        for ioc in data["iocs"]:
            r = it.add_row().cells
            r[0].text, r[1].text, r[2].text = ioc["type"], ioc["value"], ioc["source"]
    else:
        doc.add_paragraph("No IOCs identified.")
        
    doc.add_heading('13. MITRE ATT&CK MAPPING', level=1)
    if data["mitre_attack"]:
        mt = doc.add_table(rows=1, cols=3)
        mt.style = 'Table Grid'
        mt.rows[0].cells[0].text, mt.rows[0].cells[1].text, mt.rows[0].cells[2].text = "Technique", "Occurrences", "Evidence"
        for m in data["mitre_attack"]:
            r = mt.add_row().cells
            r[0].text, r[1].text, r[2].text = m["technique_name"], str(m["occurrences"]), str(m["evidence"])
    else:
        doc.add_paragraph("No MITRE ATT&CK mappings.")
        
    doc.add_heading('14. RECOMMENDED RESPONSE / RESPONSE PLAN', level=1)
    rp = data.get("response_plan") or []
    if rp:
        doc.add_paragraph("RECOMMENDED - NOT EXECUTED (Unless explicitly recorded in the response sections below)")
        for phase in rp:
            doc.add_heading(phase.get("phase"), level=2)
            for step in phase.get("steps", []):
                doc.add_paragraph(f"- {step}", style='List Bullet')
    else:
        doc.add_paragraph("NOT RECORDED")

    def add_action_entries(items, item_key):
        if not items:
            doc.add_paragraph("NOT RECORDED")
            return
        for item in items:
            if isinstance(item, dict):
                text = item.get(item_key) or item.get("action") or ""
                src = item.get("source")
                actor = item.get("actor")
                stamp = item.get("timestamp")
                line = f"- {text}"
                if src:
                    line += f"  [{src}]"
                if actor and stamp:
                    line += f" ({actor} @ {stamp})"
                elif actor:
                    line += f" ({actor})"
            else:
                line = f"- {item}"
            doc.add_paragraph(line)

    doc.add_heading('15. CONTAINMENT', level=1)
    add_action_entries(data.get("containment") or [], "action")

    doc.add_heading('16. ERADICATION', level=1)
    add_action_entries(data.get("eradication") or [], "action")

    doc.add_heading('17. RECOVERY', level=1)
    add_action_entries(data.get("recovery") or [], "action")

    doc.add_heading('20. ROOT CAUSE', level=1)
    doc.add_paragraph(data["root_cause"]["confirmed_root_cause"])
    
    doc.add_heading('21. CURRENT INCIDENT STATUS', level=1)
    doc.add_paragraph(f"Status: {data['current_status']['status']} | Severity: {data['current_status']['severity']}")
    
    doc.add_heading('22. RECOMMENDATIONS', level=1)
    add_action_entries(data["recommendations"], "recommendation")
    
    doc.add_heading('23. LESSONS LEARNED', level=1)
    add_action_entries(data["lessons_learned"], "lesson")

    doc.add_heading('24. PENDING ACTIONS', level=1)
    add_action_entries(data.get("pending_actions") or [], "action")
    
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer, 
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename=VEYLANCE_Incident_Report_{case_id}.docx"}
    )

# --------------
# PDF EXPORTER
# --------------
@router.get("/{case_id}/report/pdf")
def export_pdf(case_id: str, db: Session = Depends(get_db)):
    data = get_canonical_report_data(case_id, db)
    
    buffer = io.BytesIO()
    
    def add_header_footer(canvas, doc):
        canvas.saveState()
        canvas.setFont('Helvetica-Bold', 10)
        canvas.setStrokeColor(colors.darkblue)
        canvas.drawString(30, A4[1] - 25, "VEYLANCE SECURITY OPERATIONS")
        canvas.drawString(30, A4[1] - 37, "SECURITY INCIDENT REPORT")
        canvas.line(30, A4[1] - 42, A4[0] - 30, A4[1] - 42)
        canvas.setFont('Helvetica', 8)
        canvas.setStrokeColor(colors.grey)
        canvas.line(30, 40, A4[0] - 30, 40)
        canvas.setFillColor(colors.grey)
        canvas.drawString(30, 25, "CONFIDENTIAL - Internal Security Operations Use Only")
        canvas.drawString(A4[0] - 70, 25, f"Page {doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=30, leftMargin=30, topMargin=50, bottomMargin=50)
    styles = getSampleStyleSheet()
    
    h1 = ParagraphStyle('H1', parent=styles['Heading1'], fontSize=12, spaceAfter=10, textColor=colors.darkblue, fontName='Helvetica-Bold')
    h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontSize=10, spaceAfter=8, textColor=colors.black, fontName='Helvetica-Bold')
    body = ParagraphStyle('Body', parent=styles['Normal'], fontSize=9, spaceAfter=6, fontName='Helvetica')
    cell_style = ParagraphStyle('Cell', parent=styles['Normal'], fontSize=8, leading=10, fontName='Helvetica')
    cell_bold = ParagraphStyle('CellB', parent=styles['Normal'], fontSize=8, leading=10, fontName='Helvetica-Bold')
    
    def safe_val(val):
        if val is None or val == "": return "NOT RECORDED"
        if isinstance(val, dict) or isinstance(val, list):
            if not val: return "NOT RECORDED"
        return str(val)

    def para(text, style=cell_style):
        return Paragraph(safe_val(text), style)

    elements = []
    
    # 1. Document Control
    elements.append(Paragraph("1. DOCUMENT CONTROL", h1))
    t1 = Table([
        [para("Report ID", cell_bold), para(data["document_control"]["report_id"])],
        [para("Case ID", cell_bold), para(data["document_control"]["case_id"])],
        [para("Generated", cell_bold), para(data["document_control"]["generated_at"])],
        [para("Analyst", cell_bold), para(data["document_control"]["analyst"] or "Unassigned")],
        [para("Status", cell_bold), para(data["document_control"]["status"])],
        [para("Severity", cell_bold), para(data["document_control"]["severity"])],
        [para("Detection Source", cell_bold), para(data["incident_classification"]["detection_source"])]
    ], colWidths=[120, 415])
    t1.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.grey), ('BACKGROUND', (0,0), (0,-1), colors.whitesmoke)]))
    elements.append(t1)
    elements.append(Spacer(1, 15))
    
    # 2. Executive Summary
    elements.append(Paragraph("2. EXECUTIVE SUMMARY", h1))
    elements.append(Paragraph(safe_val(data["executive_summary"]), body))
    elements.append(Spacer(1, 15))
    
    # 3. Incident Classification
    elements.append(Paragraph("3. INCIDENT CLASSIFICATION", h1))
    ic = data["incident_classification"]
    t3 = Table([
        [para("Type", cell_bold), para(ic.get("type")), para("Category", cell_bold), para(ic.get("category", "NOT RECORDED"))],
        [para("Determination", cell_bold), para(ic.get("determination", "NOT YET DETERMINED")), para("Severity", cell_bold), para(ic.get("severity"))],
        [para("Detection Rule", cell_bold), para(ic.get("detection_rule")), "", ""]
    ], colWidths=[100, 167, 100, 168])
    t3.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (0,-1), colors.whitesmoke), ('BACKGROUND', (2,0), (2,-1), colors.whitesmoke)]))
    elements.append(t3)
    elements.append(Spacer(1, 15))

    # 4. Incident Overview
    elements.append(Paragraph("4. INCIDENT OVERVIEW", h1))
    elements.append(Paragraph(safe_val(data["incident_overview"]), body))
    elements.append(Spacer(1, 15))

    # 5. Scope
    elements.append(Paragraph("5. SCOPE & AFFECTED ASSETS", h1))
    sa = data["scope_and_assets"]
    s_data = [[para("Type", cell_bold), para("Value", cell_bold)]]
    for u in sa.get("identities", []): s_data.append([para("User"), para(u.get("username"))])
    for h in sa.get("endpoints", []): s_data.append([para("Host"), para(h.get("hostname"))])
    for n in sa.get("network", []): s_data.append([para("Network"), para(f"{n.get('source_ip')} -> {n.get('dest_ip')}")])
    for o in sa.get("other", []): s_data.append([para(o.get("type")), para(o.get("value"))])
    if len(s_data) == 1: s_data.append([para("NOT RECORDED"), para("")])
    ts = Table(s_data, colWidths=[150, 385])
    ts.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (-1,0), colors.whitesmoke)]))
    elements.append(ts)
    elements.append(Spacer(1, 15))

    # 6. Detection & Trigger
    elements.append(Paragraph("6. DETECTION & INITIAL TRIGGER", h1))
    dt = data["detection_and_trigger"]
    dt_data = [
        [para("Rule", cell_bold), para(dt.get("rule")), para("Rule ID", cell_bold), para(dt.get("rule_id", "NOT RECORDED"))],
        [para("Alert ID", cell_bold), para(dt.get("alert_id", "NOT RECORDED")), para("Severity", cell_bold), para(dt.get("severity"))],
        [para("Timestamp", cell_bold), para(dt.get("timestamp")), para("Trigger", cell_bold), para(dt.get("trigger"))],
    ]
    t6 = Table(dt_data, colWidths=[100, 167, 100, 168])
    t6.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (0,-1), colors.whitesmoke), ('BACKGROUND', (2,0), (2,-1), colors.whitesmoke)]))
    elements.append(t6)
    if dt.get("evidence"):
        elements.append(Spacer(1, 5))
        ev_data = [[para("Evidence", cell_bold)]]
        for e in dt["evidence"]: ev_data.append([para(e)])
        te = Table(ev_data, colWidths=[535])
        te.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey)]))
        elements.append(te)
    elements.append(Spacer(1, 15))
    
    # 7. Timeline
    elements.append(PageBreak())
    elements.append(Paragraph("7. INCIDENT TIMELINE", h1))
    elements.append(Paragraph("OBSERVED VS DETECTED", h2))
    t_obs = Table([
        [para("OBSERVED ACTIVITY", cell_bold), para(f"{ic.get('first_observed', 'NOT AVAILABLE IN TELEMETRY')}  to  {ic.get('last_observed', 'NOT AVAILABLE IN TELEMETRY')}")] ,
        [para("DETECTION", cell_bold), para(f"{ic.get('first_detected', 'NOT RECORDED')}  to  {ic.get('last_detected', 'NOT RECORDED')}")]
    ], colWidths=[150, 385])
    t_obs.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (0,-1), colors.whitesmoke)]))
    elements.append(t_obs)
    elements.append(Spacer(1, 10))
    if data["incident_timeline"]:
        tl_data = [[para("Timestamp", cell_bold), para("Event Type", cell_bold), para("User/Host/IP", cell_bold), para("Details", cell_bold)]]
        for ev in data["incident_timeline"]:
            tl_data.append([
                para(ev.get("timestamp")), 
                para(ev.get("type")), 
                para(f"U: {ev.get('user', '-')}<br/>H: {ev.get('host', '-')}<br/>IP: {ev.get('source_ip', '-')}"),
                para(ev.get("description"))
            ])
        tl_table = Table(tl_data, colWidths=[90, 80, 100, 265], repeatRows=1)
        tl_table.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (-1,0), colors.whitesmoke), ('VALIGN', (0,0), (-1,-1), 'TOP')]))
        elements.append(tl_table)
    else:
        elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    def create_table(header, rows, widths):
        t = Table([header] + rows, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([('GRID', (0,0), (-1,-1), 0.5, colors.lightgrey), ('BACKGROUND', (0,0), (-1,0), colors.whitesmoke)]))
        return t

    # 8. Alert Analysis
    elements.append(Paragraph("8. ALERT & DETECTION ANALYSIS", h1))
    if data.get("alert_ledger"):
        tbl = create_table(
            [para("Alert ID", cell_bold), para("Severity", cell_bold), para("Rule", cell_bold), para("Target", cell_bold), para("Timestamp", cell_bold)],
            [[para(a.get("id")), para(a.get("severity")), para(a.get("rule")), para(a.get("target")), para(a.get("created_at"))] for a in data["alert_ledger"]],
            [100, 50, 185, 100, 100]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 9. IOC / TI
    elements.append(Paragraph("9. INDICATORS OF COMPROMISE / THREAT INTELLIGENCE", h1))
    if data.get("iocs"):
        tbl = create_table(
            [para("Type", cell_bold), para("Value", cell_bold), para("Source", cell_bold), para("Observed", cell_bold)],
            [[para(i.get("type")), para(i.get("value")), para(i.get("source")), para(i.get("first_observed"))] for i in data["iocs"]],
            [60, 275, 100, 100]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 10. Identity / Host Analysis
    elements.append(KeepTogether([Paragraph("10. IDENTITY & HOST ANALYSIS", h1), Paragraph("NOT RECORDED", body)]))
    elements.append(Spacer(1, 15))

    # 11. MITRE ATT&CK
    elements.append(Paragraph("11. MITRE ATT&CK MAPPING", h1))
    if data.get("mitre_attack"):
        tbl = create_table(
            [para("Technique ID", cell_bold), para("Technique Name", cell_bold), para("Occurrences", cell_bold)],
            [[para(m.get("technique_id")), para(m.get("technique_name")), para(m.get("occurrences"))] for m in data["mitre_attack"]],
            [100, 335, 100]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 12. Investigation Findings
    elements.append(Paragraph("12. INVESTIGATION SUMMARY / FINDINGS", h1))
    if data.get("evidence_and_findings"):
        tbl = create_table(
            [para("Finding", cell_bold), para("Source", cell_bold), para("Time", cell_bold)],
            [[para(f.get("finding")), para(f.get("source")), para(f.get("timestamp"))] for f in data["evidence_and_findings"]],
            [335, 100, 100]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 13. Correlated Activity
    ca = data.get("correlated_activity", [])
    elements.append(Paragraph("13. CORRELATED ACTIVITY", h1))
    if ca:
        ca_data = [[para("Timestamp", cell_bold), para("Event", cell_bold), para("Relationship", cell_bold)]]
        for c in ca: ca_data.append([para(c.get("timestamp")), para(c.get("event")), para(c.get("relationship"))])
        elements.append(KeepTogether([create_table(ca_data[0], ca_data[1:], [100, 235, 200])]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 14. Impact
    ia = data.get("impact_assessment", {})
    elements.append(KeepTogether([
        Paragraph("14. IMPACT ASSESSMENT", h1),
        create_table([], [
            [para("Security Impact", cell_bold), para(ia.get("security_impact", "NOT YET DETERMINED"))],
            [para("Operational Impact", cell_bold), para(ia.get("operational_impact", "NOT YET DETERMINED"))],
            [para("Data Impact", cell_bold), para(ia.get("data_impact", "NOT YET DETERMINED"))],
        ], [150, 385])
    ]))
    elements.append(Spacer(1, 15))

    # Response Plan
    rp = data.get("response_plan", [])
    elements.append(Paragraph("14b. RECOMMENDED RESPONSE / RESPONSE PLAN", h1))
    if rp:
        rp_data = [[para("Phase", cell_bold), para("Steps", cell_bold)]]
        for phase in rp:
            rp_data.append([para(phase.get("phase")), para("<br/>".join(["• " + str(s) for s in phase.get("steps", [])]))])
        elements.append(KeepTogether([create_table(rp_data[0], rp_data[1:], [150, 385])]))
    else:
        elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 15. Containment
    c_vals = data.get("containment", [])
    elements.append(Paragraph("15. CONTAINMENT", h1))
    if c_vals:
        c_data = [[para("Action", cell_bold), para("Source", cell_bold), para("Actor", cell_bold), para("Timestamp", cell_bold)]]
        for c in c_vals: c_data.append([para(c.get("action")), para(c.get("source") or "NOT RECORDED"), para(c.get("actor") or "-"), para(c.get("timestamp") or "-")])
        elements.append(KeepTogether([create_table(c_data[0], c_data[1:], [250, 125, 80, 80])]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))
    
    # 16. Eradication
    e_vals = data.get("eradication", [])
    elements.append(Paragraph("16. ERADICATION", h1))
    if e_vals:
        e_data = [[para("Action", cell_bold), para("Source", cell_bold), para("Actor", cell_bold), para("Timestamp", cell_bold)]]
        for e in e_vals: e_data.append([para(e.get("action")), para(e.get("source") or "NOT RECORDED"), para(e.get("actor") or "-"), para(e.get("timestamp") or "-")])
        elements.append(KeepTogether([create_table(e_data[0], e_data[1:], [250, 125, 80, 80])]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))
    
    # 17. Recovery
    r_vals = data.get("recovery", [])
    elements.append(Paragraph("17. RECOVERY", h1))
    if r_vals:
        r_data = [[para("Action", cell_bold), para("Source", cell_bold), para("Actor", cell_bold), para("Timestamp", cell_bold)]]
        for r in r_vals: r_data.append([para(r.get("action")), para(r.get("source") or "NOT RECORDED"), para(r.get("actor") or "-"), para(r.get("timestamp") or "-")])
        elements.append(KeepTogether([create_table(r_data[0], r_data[1:], [250, 125, 80, 80])]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))
    
    # 18. Root Cause
    rc = data.get("root_cause", {})
    elements.append(KeepTogether([
        Paragraph("18. ROOT CAUSE / CONTRIBUTING FACTORS", h1),
        Paragraph(safe_val(rc.get("confirmed_root_cause", "NOT YET DETERMINED")), body)
    ]))
    elements.append(Spacer(1, 15))

    # 19. Recommendations
    recs = data.get("recommendations", [])
    elements.append(Paragraph("19. RECOMMENDATIONS", h1))
    if recs:
        tbl = create_table(
            [para("Recommendation", cell_bold), para("Source", cell_bold)],
            [[para(r.get("recommendation") if isinstance(r, dict) else str(r)), para(r.get("source") if isinstance(r, dict) else "ANALYST RECORDED ACTION")] for r in recs],
            [400, 135]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 20. Lessons Learned
    ll = data.get("lessons_learned", [])
    if ll == "NOT RECORDED": ll = []
    elements.append(Paragraph("20. LESSONS LEARNED", h1))
    if ll:
        tbl = create_table(
            [para("Lesson", cell_bold), para("Source", cell_bold)],
            [[para(l.get("lesson") if isinstance(l, dict) else str(l)), para(l.get("source") if isinstance(l, dict) else "ANALYST RECORDED ACTION")] for l in ll],
            [400, 135]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 21. Pending Actions
    pa = data.get("pending_actions", [])
    elements.append(Paragraph("21. PENDING ACTIONS", h1))
    if pa:
        tbl = create_table(
            [para("Action", cell_bold), para("Source", cell_bold)],
            [[para(a.get("action") if isinstance(a, dict) else str(a)), para(a.get("source") if isinstance(a, dict) else "ANALYST RECORDED ACTION")] for a in pa],
            [400, 135]
        )
        elements.append(KeepTogether([tbl]))
    else: elements.append(Paragraph("NOT RECORDED", body))
    elements.append(Spacer(1, 15))

    # 22. Determination & Closure
    cs = data.get("current_status", {})
    elements.append(KeepTogether([
        Paragraph("22. DETERMINATION & CLOSURE", h1),
        create_table([], [
            [para("Determination", cell_bold), para(ic.get("determination", "NOT RECORDED"))],
            [para("Final Status", cell_bold), para(cs.get("status", "NOT RECORDED"))],
            [para("Closure Timestamp", cell_bold), para(cs.get("last_updated", "NOT RECORDED"))]
        ], [150, 385])
    ]))
    elements.append(Spacer(1, 15))

    # 23. Technical Appendix
    app = data.get("appendix", {})
    elements.append(KeepTogether([
        Paragraph("23. TECHNICAL APPENDIX", h1),
        create_table([], [
            [para("Event IDs", cell_bold), para(", ".join(app.get("event_ids", [])) or "NOT RECORDED")],
            [para("Alert IDs", cell_bold), para(", ".join(app.get("alert_ids", [])) or "NOT RECORDED")],
            [para("IOC References", cell_bold), para(", ".join(app.get("ioc_references", [])) or "NOT RECORDED")]
        ], [150, 385])
    ]))
    
    doc.build(elements, onFirstPage=add_header_footer, onLaterPages=add_header_footer)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer, 
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=VEYLANCE_Incident_Report_{case_id}.pdf"}
    )

# --------------
# CSV EXPORTER
# --------------
@router.get("/{case_id}/report/csv")
def export_csv(case_id: str, db: Session = Depends(get_db)):
    data = get_canonical_report_data(case_id, db)
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    writer.writerow(["Section", "Case ID", "Report ID", "Generated", "Status", "Priority", "Analyst"])
    writer.writerow(["Document Control", data["document_control"]["case_id"], data["document_control"]["report_id"], data["document_control"]["generated_at"], data["document_control"]["status"], data["document_control"]["severity"], data["document_control"]["analyst"]])
    
    writer.writerow([])
    writer.writerow(["Section", "Alert ID", "Severity", "Rule", "Timestamp", "Evidence"])
    for alert in data["alert_ledger"]:
        writer.writerow(["Alert Ledger", alert["id"], alert["severity"], alert["rule"], alert["created_at"], str(alert["evidence"])])
        
    writer.writerow([])
    writer.writerow(["Section", "Timestamp", "Event ID", "Type", "Source", "User", "Host", "Source IP", "Description"])
    for ev in data["incident_timeline"]:
        writer.writerow(["Timeline", ev["timestamp"], ev["event_id"], ev["type"], ev["source"], ev["user"], ev["host"], ev["source_ip"], ev["description"]])
        
    writer.writerow([])
    writer.writerow(["Section", "Type", "Value", "Source", "First Observed"])
    for ioc in data["iocs"]:
        writer.writerow(["IOCs", ioc["type"], ioc["value"], ioc["source"], ioc["first_observed"]])

    writer.writerow([])
    writer.writerow(["Section", "Phase", "Step", "Source"])
    for phase in data.get("response_plan") or []:
        for step in phase.get("steps") or []:
            writer.writerow(["Response Plan", phase.get("phase"), step, "RECOMMENDED - NOT EXECUTED"])

    def write_entries(section, items, item_key):
        writer.writerow([])
        writer.writerow(["Section", "Entry", "Source", "Actor", "Timestamp"])
        for item in items or []:
            if isinstance(item, dict):
                writer.writerow([
                    section,
                    item.get(item_key) or item.get("action") or "",
                    item.get("source") or "ANALYST RECORDED ACTION",
                    item.get("actor") or "-",
                    item.get("timestamp") or "-"
                ])
            else:
                writer.writerow([section, str(item), "ANALYST RECORDED ACTION", "-", "-"])

    write_entries("Containment", data.get("containment"), "action")
    write_entries("Eradication", data.get("eradication"), "action")
    write_entries("Recovery", data.get("recovery"), "action")
    write_entries("Recommendations", data.get("recommendations"), "recommendation")
    write_entries("Lessons Learned", data.get("lessons_learned"), "lesson")
    write_entries("Pending Actions", data.get("pending_actions"), "action")

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=VEYLANCE_Incident_Report_{case_id}.csv"}
    )
