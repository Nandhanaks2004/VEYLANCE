import uuid
from datetime import datetime, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import and_, func, or_
from backend.models.events import NormalizedEvent
from backend.models.cases import Alert

def run_detection_engine(event: NormalizedEvent, db: Session) -> Optional[Alert]:
    """
    Evaluates an incoming event against deterministic detection rules.
    Returns an Alert if one is generated.
    """
    alert = None

    # Check for authentication events
    is_failed_login = event.event_id == "4625" or event.event_type in ["authentication_failure", "login_failed"]
    is_success_login = event.event_id == "4624" or event.event_type in ["authentication_success", "login_success"]

    # RULE-001: MITRE T1110 - Brute Force / Credential Access
    if is_failed_login:
        window_seconds = 300 # 5 minutes
        threshold = 5
        cutoff_time = event.timestamp - timedelta(seconds=window_seconds)
        
        recent_failures = db.query(NormalizedEvent).filter(
            and_(
                or_(NormalizedEvent.event_id == "4625", NormalizedEvent.event_type.in_(["authentication_failure", "login_failed"])),
                or_(NormalizedEvent.source_ip == event.source_ip, NormalizedEvent.username == event.username),
                NormalizedEvent.timestamp >= cutoff_time
            )
        ).order_by(NormalizedEvent.timestamp.asc()).all()
        
        if len(recent_failures) >= threshold:
            existing_alert = db.query(Alert).filter(
                and_(
                    Alert.rule_id == "RULE-001",
                    or_(Alert.source_ip == event.source_ip, Alert.username == event.username),
                    Alert.timestamp >= cutoff_time
                )
            ).first()
            
            if not existing_alert:
                alert = Alert(
                    id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                    rule_id="RULE-001",
                    rule_name="MITRE T1110 - Brute Force / Credential Access",
                    severity="HIGH",
                    confidence=0.85,
                    timestamp=datetime.utcnow(),
                    first_seen=recent_failures[0].timestamp,
                    last_seen=recent_failures[-1].timestamp,
                    username=event.username,
                    hostname=event.hostname,
                    source_ip=event.source_ip,
                    evidence=[f"{len(recent_failures)} failed logins from {event.source_ip} for user {event.username} within 5 minutes"],
                    related_events=[e.id for e in recent_failures],
                    status="NEW"
                )

    # RULE-002: Account Compromise - Successful Login After Brute Force
    elif is_success_login:
        window_seconds = 600 # 10 minutes
        cutoff_time = event.timestamp - timedelta(seconds=window_seconds)
        
        recent_failures = db.query(NormalizedEvent).filter(
            and_(
                or_(NormalizedEvent.event_id == "4625", NormalizedEvent.event_type.in_(["authentication_failure", "login_failed"])),
                NormalizedEvent.username == event.username,
                NormalizedEvent.timestamp >= cutoff_time
            )
        ).order_by(NormalizedEvent.timestamp.asc()).all()
        
        if len(recent_failures) >= 5:
            alert = Alert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                rule_id="RULE-002",
                rule_name="Account Compromise - Successful Login After Brute Force",
                severity="CRITICAL",
                confidence=0.95,
                timestamp=datetime.utcnow(),
                first_seen=recent_failures[0].timestamp,
                last_seen=event.timestamp,
                username=event.username,
                hostname=event.hostname,
                source_ip=event.source_ip,
                evidence=[f"Multiple ({len(recent_failures)}) failed logins followed by successful login from {event.source_ip} for user {event.username}"],
                related_events=[e.id for e in recent_failures] + [event.id],
                status="NEW"
            )

    # Process and Command Line Analysis
    cmd = str(event.command_line or "").lower()
    proc = str(event.process or "").lower()
    
    is_powershell = "powershell.exe" in proc or "pwsh.exe" in proc

    # RULE-003: MITRE T1059.001 - Suspicious PowerShell Execution
    if not alert and is_powershell:
        suspicious_flags = ["-enc", "-nop", "-w hidden", "downloadstring", "iex", "encodedcommand"]
        if any(flag in cmd for flag in suspicious_flags):
            alert = Alert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                rule_id="RULE-003",
                rule_name="MITRE T1059.001 - Suspicious PowerShell Execution",
                severity="HIGH",
                confidence=0.95,
                timestamp=datetime.utcnow(),
                first_seen=event.timestamp,
                last_seen=event.timestamp,
                username=event.username,
                hostname=event.hostname,
                source_ip=event.source_ip,
                evidence=[f"Suspicious PowerShell execution detected: {event.command_line}"],
                related_events=[event.id],
                status="NEW"
            )

    # RULE-004: MITRE T1071 - Malicious Outbound C2 Connection
    if not alert and (event.event_id == "3" or event.event_type == "network_connection"):
        dest_ip = str(event.destination_ip or "")
        malicious_ips = ["185.110.22.14", "192.168.1.105"] # 192.168.1.105 acting as test IOC
        if dest_ip in malicious_ips:
            alert = Alert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                rule_id="RULE-004",
                rule_name="MITRE T1071 - Malicious Outbound C2 Connection",
                severity="HIGH",
                confidence=0.99,
                timestamp=datetime.utcnow(),
                first_seen=event.timestamp,
                last_seen=event.timestamp,
                username=event.username,
                hostname=event.hostname,
                source_ip=event.source_ip,
                evidence=[f"Outbound network connection to known malicious C2 IP: {dest_ip}"],
                related_events=[event.id],
                status="NEW"
            )

    # RULE-005: Impossible Travel (VPN)
    if not alert and event.event_type == "vpn_session" and event.username:
        window_hours = 24
        cutoff_time = event.timestamp - timedelta(hours=window_hours)
        
        # Check previous VPN sessions for this user
        prev_session = db.query(NormalizedEvent).filter(
            and_(
                NormalizedEvent.event_type == "vpn_session",
                NormalizedEvent.username == event.username,
                NormalizedEvent.timestamp >= cutoff_time,
                NormalizedEvent.timestamp < event.timestamp,
                NormalizedEvent.source_ip != event.source_ip
            )
        ).order_by(NormalizedEvent.timestamp.desc()).first()
        
        if prev_session:
            # Simplistic check: if source_ips differ within 24 hours, flag it
            # In production, this would do a GeoIP lookup and distance calculation
            alert = Alert(
                id=f"ALT-{uuid.uuid4().hex[:8].upper()}",
                rule_id="RULE-005",
                rule_name="Impossible Travel (VPN Anomaly)",
                severity="CRITICAL",
                confidence=0.90,
                timestamp=datetime.utcnow(),
                first_seen=prev_session.timestamp,
                last_seen=event.timestamp,
                username=event.username,
                hostname=event.hostname,
                source_ip=event.source_ip,
                evidence=[f"User {event.username} connected from {event.source_ip} shortly after connecting from {prev_session.source_ip}"],
                related_events=[prev_session.id, event.id],
                status="NEW"
            )

    if alert:
        db.add(alert)
        db.commit()
                
    return alert
