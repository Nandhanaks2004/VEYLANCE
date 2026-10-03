import uuid
import re
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import and_, func, or_
from backend.models.events import NormalizedEvent
from backend.models.cases import Alert
from backend.models.rules import DetectionRule

def evaluate_threshold_rule(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    window = conditions.get("window_seconds", 300)
    threshold = conditions.get("threshold", 5)
    match_fields = conditions.get("match_fields", [])
    
    cutoff_time = event.timestamp - timedelta(seconds=window)
    
    query = db.query(NormalizedEvent).filter(
        NormalizedEvent.event_type == conditions.get("event_type", event.event_type),
        NormalizedEvent.timestamp >= cutoff_time
    )
    
    # Apply match fields dynamically
    for field in match_fields:
        val = getattr(event, field, None)
        if val:
            query = query.filter(getattr(NormalizedEvent, field) == val)
            
    recent_events = query.order_by(NormalizedEvent.timestamp.asc()).all()
    
    if len(recent_events) >= threshold:
        # Check if alert already exists for this rule and match fields in the window
        alert_query = db.query(Alert).filter(
            Alert.rule_id == rule.id,
            Alert.timestamp >= cutoff_time
        )
        for field in match_fields:
            val = getattr(event, field, None)
            if val and hasattr(Alert, field):
                alert_query = alert_query.filter(getattr(Alert, field) == val)
                
        existing = alert_query.first()
        if not existing:
            # Generate detailed explanation based on actual evaluation data
            group_by_str = f" for the same {conditions.get('group_by')}" if conditions.get("group_by") else ""
            explanation = f"{len(recent_events)} {conditions.get('event_type', 'events')} within {window} seconds{group_by_str} -> threshold reached -> alert created"
            
            return Alert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                rule_id=rule.id,
                rule_name=rule.name,
                severity=rule.severity,
                confidence=0.85,
                timestamp=datetime.utcnow(),
                first_seen=recent_events[0].timestamp,
                last_seen=recent_events[-1].timestamp,
                username=event.username,
                hostname=event.hostname,
                source_ip=event.source_ip,
                evidence=[explanation],
                related_events=[e.id for e in recent_events],
                status="NEW"
            )
    return None

def evaluate_regex_rule(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    target_field = conditions.get("target_field")
    pattern = conditions.get("regex_pattern")
    if not target_field or not pattern: return None
    
    val = str(getattr(event, target_field, "")) or ""
    if re.search(pattern, val):
        explanation = f"field = {target_field}, pattern = {pattern}, actual = {val} -> regex matched -> alert created"
        return Alert(
            id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
            rule_id=rule.id,
            rule_name=rule.name,
            severity=rule.severity,
            confidence=0.95,
            timestamp=datetime.utcnow(),
            first_seen=event.timestamp,
            last_seen=event.timestamp,
            username=event.username,
            hostname=event.hostname,
            source_ip=event.source_ip,
            evidence=[explanation],
            related_events=[event.id],
            status="NEW"
        )
    return None

def evaluate_exact_match_rule(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    target_field = conditions.get("target_field")
    match_value = conditions.get("match_value")
    if not target_field or not match_value: return None
    
    val = str(getattr(event, target_field, "")) or ""
    if val == str(match_value):
        explanation = f"field = {target_field}, expected = {match_value}, actual = {val} -> exact match -> alert created"
        return Alert(
            id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
            rule_id=rule.id,
            rule_name=rule.name,
            severity=rule.severity,
            confidence=0.99,
            timestamp=datetime.utcnow(),
            first_seen=event.timestamp,
            last_seen=event.timestamp,
            username=event.username,
            hostname=event.hostname,
            source_ip=event.source_ip,
            evidence=[explanation],
            related_events=[event.id],
            status="NEW"
        )
    return None

def evaluate_sequence_rule(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    sequence = conditions.get("sequence", [])
    window = conditions.get("window_seconds", 600)
    match_fields = conditions.get("match_fields", ["username"])
    
    if len(sequence) != 2:
        return None # Only supporting 2-step sequences for now
        
    step1 = sequence[0]
    step2 = sequence[1]
    
    # Fast exit if event doesn't match step2
    if event.event_type != step2.get("event_type"):
        return None
        
    cutoff_time = event.timestamp - timedelta(seconds=window)
    
    query = db.query(NormalizedEvent).filter(
        NormalizedEvent.event_type == step1.get("event_type"),
        NormalizedEvent.timestamp >= cutoff_time,
        NormalizedEvent.timestamp < event.timestamp
    )
    
    for field in match_fields:
        val = getattr(event, field, None)
        if val:
            query = query.filter(getattr(NormalizedEvent, field) == val)
            
    recent_events = query.order_by(NormalizedEvent.timestamp.asc()).all()
    
    if len(recent_events) >= step1.get("count", 1):
        # We matched the sequence!
        explanation = f"sequence = {len(recent_events)}x '{step1.get('event_type')}' followed by '{step2.get('event_type')}' within {window}s -> sequence matched -> alert created"
        return Alert(
            id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
            rule_id=rule.id,
            rule_name=rule.name,
            severity=rule.severity,
            confidence=0.95,
            timestamp=datetime.utcnow(),
            first_seen=recent_events[0].timestamp,
            last_seen=event.timestamp,
            username=event.username,
            hostname=event.hostname,
            source_ip=event.source_ip,
            evidence=[explanation],
            related_events=[e.id for e in recent_events] + [event.id],
            status="NEW"
        )
    return None

def evaluate_impossible_travel(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    expected_event_type = conditions.get("event_type", "vpn_session")
    if event.event_type != expected_event_type or not event.username:
        return None
        
    window = conditions.get("window_seconds", 86400)
    cutoff_time = event.timestamp - timedelta(seconds=window)
    
    prev_session = db.query(NormalizedEvent).filter(
        and_(
            NormalizedEvent.event_type == expected_event_type,
            NormalizedEvent.username == event.username,
            NormalizedEvent.timestamp >= cutoff_time,
            NormalizedEvent.timestamp < event.timestamp,
            NormalizedEvent.source_ip != event.source_ip
        )
    ).order_by(NormalizedEvent.timestamp.desc()).first()
    
    if prev_session:
        explanation = f"user = {event.username}, ip_1 = {prev_session.source_ip}, ip_2 = {event.source_ip}, window = {window}s -> impossible travel detected -> alert created"
        return Alert(
            id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
            rule_id=rule.id,
            rule_name=rule.name,
            severity=rule.severity,
            confidence=0.90,
            timestamp=datetime.utcnow(),
            first_seen=prev_session.timestamp,
            last_seen=event.timestamp,
            username=event.username,
            hostname=event.hostname,
            source_ip=event.source_ip,
            evidence=[explanation],
            related_events=[prev_session.id, event.id],
            status="NEW"
        )
    return None

def evaluate_business_hours_anomaly(event: NormalizedEvent, rule: DetectionRule, conditions: Dict[str, Any], db: Session) -> Optional[Alert]:
    expected_event_type = conditions.get("event_type", "authentication_success")
    if event.event_type != expected_event_type:
        return None
        
    start_hour = conditions.get("start_hour", 8)
    end_hour = conditions.get("end_hour", 18)
    
    event_hour = event.timestamp.hour
    
    # Check if outside business hours
    if event_hour < start_hour or event_hour >= end_hour:
        explanation = f"Event '{event.event_type}' occurred at {event_hour}:00, which is outside business hours ({start_hour}:00 - {end_hour}:00) -> alert created"
        return Alert(
            id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
            rule_id=rule.id,
            rule_name=rule.name,
            severity=rule.severity,
            confidence=0.85,
            timestamp=datetime.utcnow(),
            first_seen=event.timestamp,
            last_seen=event.timestamp,
            username=event.username,
            hostname=event.hostname,
            source_ip=event.source_ip,
            evidence=[explanation],
            related_events=[event.id],
            status="NEW"
        )
    return None

def run_detection_engine(event: NormalizedEvent, db: Session) -> Optional[Alert]:
    rules = db.query(DetectionRule).filter(DetectionRule.enabled == True).all()
    
    for rule in rules:
        cond = rule.conditions
        if not isinstance(cond, dict):
            continue
            
        rule_type = cond.get("type")
        
        # Fast filter
        if cond.get("event_type") and cond.get("event_type") != event.event_type:
            continue
            
        alert = None
        if rule_type == "threshold":
            alert = evaluate_threshold_rule(event, rule, cond, db)
        elif rule_type == "regex":
            alert = evaluate_regex_rule(event, rule, cond, db)
        elif rule_type == "exact_match":
            alert = evaluate_exact_match_rule(event, rule, cond, db)
        elif rule_type == "sequence":
            alert = evaluate_sequence_rule(event, rule, cond, db)
        elif rule_type == "impossible_travel":
            alert = evaluate_impossible_travel(event, rule, cond, db)
        elif rule_type == "business_hours_anomaly":
            alert = evaluate_business_hours_anomaly(event, rule, cond, db)
            
        if alert:
            db.add(alert)
            db.commit()
            return alert
            
    return None


class MockQuery:
    def __init__(self, items):
        self.items = items
    def filter(self, *args, **kwargs):
        return self
    def order_by(self, *args, **kwargs):
        return self
    def all(self):
        return self.items
    def first(self):
        return self.items[0] if self.items else None

class MockDB:
    def __init__(self, items):
        self.items = items
    def query(self, model):
        if model.__name__ == 'Alert':
            return MockQuery([]) # No previous alerts
        return MockQuery(self.items)

def test_rule_on_event(event_data: dict, rule_data: dict) -> dict:
    from backend.models.events import NormalizedEvent
    from backend.models.rules import DetectionRule
    
    # Initialize response format
    result = {
        "rule_id": rule_data.get("id", "TEST-RULE"),
        "rule_name": rule_data.get("name", "Test Rule"),
        "rule_type": rule_data.get("conditions", {}).get("type", "unknown"),
        "matched": False,
        "evaluated_conditions": rule_data.get("conditions", {}),
        "actual_values": {},
        "expected_values": {},
        "explanation": "",
        "sample_event": event_data,
        "alert_preview": None
    }
    
    # Build models
    event = NormalizedEvent(**event_data)
    if not event.timestamp:
        event.timestamp = datetime.utcnow()
    if not event.id:
        event.id = "EVT-TEST"
        
    rule = DetectionRule(**rule_data)
    cond = rule.conditions
    rule_type = cond.get("type")
    
    # Evaluate basic requirements first for NO MATCH explanation
    expected_type = cond.get("event_type")
    if expected_type and expected_type != event.event_type:
        if rule_type != "sequence":
            result["explanation"] = f"Event type '{event.event_type}' does not match expected '{expected_type}'"
            result["expected_values"] = {"event_type": expected_type}
            result["actual_values"] = {"event_type": event.event_type}
            return result

    # Evaluate NO MATCH logic manually first to generate exact explanations
    if rule_type == "regex":
        tf = cond.get("target_field")
        pat = cond.get("regex_pattern")
        val = str(getattr(event, tf, ""))
        result["expected_values"] = {tf: pat}
        result["actual_values"] = {tf: val}
        if not (pat and re.search(pat, val)):
            result["explanation"] = f"Regex failed to match field '{tf}' with value '{val}'"
            return result
            
    elif rule_type == "exact_match":
        tf = cond.get("target_field")
        mv = cond.get("match_value")
        val = str(getattr(event, tf, ""))
        result["expected_values"] = {tf: mv}
        result["actual_values"] = {tf: val}
        if val != str(mv):
            result["explanation"] = f"Failed exact match on field '{tf}'. Expected '{mv}', got '{val}'"
            return result
            
    elif rule_type == "impossible_travel":
        if event.event_type != "vpn_session" or not event.username:
            result["explanation"] = "Impossible travel requires event_type 'vpn_session' and a valid username."
            result["expected_values"] = {"event_type": "vpn_session", "username": "*"}
            result["actual_values"] = {"event_type": event.event_type, "username": event.username}
            return result
            
    elif rule_type == "sequence":
        seq = cond.get("sequence", [])
        if len(seq) == 2:
            step2 = seq[1]
            if event.event_type != step2.get("event_type"):
                result["explanation"] = f"Event type '{event.event_type}' does not match sequence trigger (step 2) expected '{step2.get('event_type')}'"
                result["expected_values"] = {"event_type": step2.get("event_type")}
                result["actual_values"] = {"event_type": event.event_type}
                return result

    # Set up Mock DB to force a MATCH via canonical functions
    mock_events = []
    if rule_type == "threshold":
        thresh = cond.get("threshold", 5)
        # Create identical mock events
        mock_events = [event] * thresh
    elif rule_type == "sequence":
        # Create mock step 1 event
        seq = cond.get("sequence", [])
        if len(seq) == 2:
            step1 = seq[0]
            mock_evt = NormalizedEvent(**event_data)
            mock_evt.event_type = step1.get("event_type")
            mock_evt.timestamp = event.timestamp - timedelta(minutes=1)
            mock_events = [mock_evt] * step1.get("count", 1)
    elif rule_type == "impossible_travel":
        mock_evt = NormalizedEvent(**event_data)
        mock_evt.source_ip = "1.2.3.4" # different IP
        mock_evt.timestamp = event.timestamp - timedelta(hours=1)
        mock_events = [mock_evt]
        
    db = MockDB(mock_events)
    
    # Run canonical function!
    alert = None
    if rule_type == "threshold":
        alert = evaluate_threshold_rule(event, rule, cond, db)
    elif rule_type == "regex":
        alert = evaluate_regex_rule(event, rule, cond, db)
    elif rule_type == "exact_match":
        alert = evaluate_exact_match_rule(event, rule, cond, db)
    elif rule_type == "sequence":
        alert = evaluate_sequence_rule(event, rule, cond, db)
    elif rule_type == "impossible_travel":
        alert = evaluate_impossible_travel(event, rule, cond, db)
        
    if alert:
        result["matched"] = True
        result["explanation"] = alert.evidence[0] if alert.evidence else "Conditions matched."
        
        # Build alert preview
        alert_dict = {
            "id": alert.id,
            "rule_id": alert.rule_id,
            "rule_name": alert.rule_name,
            "severity": alert.severity,
            "confidence": alert.confidence,
            "timestamp": alert.timestamp.isoformat() if hasattr(alert.timestamp, 'isoformat') else alert.timestamp,
            "username": alert.username,
            "hostname": alert.hostname,
            "source_ip": alert.source_ip,
            "evidence": alert.evidence,
            "status": "NEW"
        }
        result["alert_preview"] = alert_dict
        
        # Populate actual values for successful match
        if rule_type == "threshold":
            for f in cond.get("match_fields", []):
                result["actual_values"][f] = getattr(event, f, None)
                result["expected_values"][f] = "Matching group"
        elif rule_type == "sequence":
            for f in cond.get("match_fields", []):
                result["actual_values"][f] = getattr(event, f, None)
                result["expected_values"][f] = "Matching group"
                
    return result
