from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from pydantic import BaseModel
import uuid

from backend.core.database import get_db
from backend.models.rules import DetectionRule

router = APIRouter()

class RuleCondition(BaseModel):
    type: str # 'threshold', 'sequence', 'regex', 'exact_match', 'business_hours_anomaly'
    event_type: Optional[str] = None
    event_id: Optional[str] = None
    window_seconds: Optional[int] = None
    threshold: Optional[int] = None
    match_fields: Optional[List[str]] = None
    regex_pattern: Optional[str] = None
    target_field: Optional[str] = None
    # For sequences
    sequence: Optional[List[Dict[str, Any]]] = None
    # For business_hours_anomaly
    start_hour: Optional[int] = None
    end_hour: Optional[int] = None

class DetectionRuleCreate(BaseModel):
    name: str
    description: str
    severity: str
    enabled: bool = True
    mitre_technique_id: Optional[str] = None
    conditions: RuleCondition

class DetectionRuleResponse(BaseModel):
    id: str
    name: str
    description: str
    severity: str
    enabled: bool
    mitre_technique_id: Optional[str]
    conditions: Any

    class Config:
        orm_mode = True

@router.get("", response_model=List[DetectionRuleResponse])
def get_rules(db: Session = Depends(get_db)):
    rules = db.query(DetectionRule).all()
    # Create default rules if none exist
    if not rules:
        default_rules = [
            DetectionRule(
                id="RULE-001",
                name="Brute Force",
                description="5 failed logins in 5 mins",
                severity="HIGH",
                mitre_technique_id="T1110",
                conditions={"type": "threshold", "event_type": "authentication_failure", "window_seconds": 300, "threshold": 5, "match_fields": ["username"]}
            ),
            DetectionRule(
                id="RULE-002",
                name="Account Compromise - Successful Login After Brute Force",
                description="Multiple failed logins followed by successful login",
                severity="CRITICAL",
                mitre_technique_id="T1110",
                conditions={"type": "sequence", "window_seconds": 600, "sequence": [{"event_type": "authentication_failure", "count": 5}, {"event_type": "authentication_success", "count": 1}], "match_fields": ["username"]}
            ),
            DetectionRule(
                id="RULE-003",
                name="Suspicious PowerShell",
                description="PowerShell execution with suspicious flags",
                severity="HIGH",
                mitre_technique_id="T1059.001",
                conditions={"type": "regex", "target_field": "command_line", "regex_pattern": "(?i)(-enc|-nop|-w hidden|downloadstring|iex|encodedcommand)"}
            ),
            DetectionRule(
                id="RULE-004",
                name="Malicious Outbound C2 Connection",
                description="Outbound network connection to known malicious C2 IP",
                severity="HIGH",
                mitre_technique_id="T1071",
                conditions={"type": "exact_match", "event_type": "network_connection", "target_field": "destination_ip", "match_value": "192.168.1.105"}
            ),
            DetectionRule(
                id="RULE-005",
                name="Impossible Travel (VPN Anomaly)",
                description="User connected from different IPs shortly after each other",
                severity="CRITICAL",
                mitre_technique_id="T1078",
                conditions={"type": "impossible_travel", "window_seconds": 86400, "event_type": "vpn_session"}
            )
        ]
        db.add_all(default_rules)
        db.commit()
        rules = db.query(DetectionRule).all()
    return rules

@router.post("", response_model=DetectionRuleResponse)
def create_rule(rule: DetectionRuleCreate, db: Session = Depends(get_db)):
    new_rule = DetectionRule(
        id=f"RULE-{uuid.uuid4().hex[:6].upper()}",
        name=rule.name,
        description=rule.description,
        severity=rule.severity,
        enabled=rule.enabled,
        mitre_technique_id=rule.mitre_technique_id,
        conditions=rule.conditions.dict()
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule

@router.delete("/{rule_id}")
def delete_rule(rule_id: str, db: Session = Depends(get_db)):
    rule = db.query(DetectionRule).filter(DetectionRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    db.delete(rule)
    db.commit()
    return {"status": "success"}

@router.post("/{rule_id}/test")
def test_rule(rule_id: str, event_data: Dict[str, Any], db: Session = Depends(get_db)):
    rule = db.query(DetectionRule).filter(DetectionRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    from backend.services.detection import test_rule_on_event
    rule_dict = {
        "id": rule.id,
        "name": rule.name,
        "description": rule.description,
        "severity": rule.severity,
        "conditions": rule.conditions,
        "enabled": rule.enabled
    }
    
    return test_rule_on_event(event_data, rule_dict)
