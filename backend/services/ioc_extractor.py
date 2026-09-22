import uuid
import re
from sqlalchemy.orm import Session
from backend.models.events import NormalizedEvent
from backend.models.iocs import IOC, ThreatIntelligence
from datetime import datetime

IP_REGEX = re.compile(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b')
DOMAIN_REGEX = re.compile(r'\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b')
URL_REGEX = re.compile(r'https?://[^\s<>"\']+')
MD5_REGEX = re.compile(r'\b[A-Fa-f0-9]{32}\b')
SHA1_REGEX = re.compile(r'\b[A-Fa-f0-9]{40}\b')
SHA256_REGEX = re.compile(r'\b[A-Fa-f0-9]{64}\b')
FILE_REGEX = re.compile(r'[A-Za-z]:\\[^\s<>"\']+|/[^\s<>"\']+\.(?:exe|dll|ps1|bat|cmd|vbs|js|py|sh|jar|msi|doc|docx|xls|xlsx|pdf|zip|rar|7z)\b', re.IGNORECASE)

INTERNAL_IP_PREFIXES = ("10.", "192.168.", "172.16.", "172.17.", "172.18.", "172.19.",
                        "172.20.", "172.21.", "172.22.", "172.23.", "172.24.", "172.25.",
                        "172.26.", "172.27.", "172.28.", "172.29.", "172.30.", "172.31.",
                        "127.", "169.254.")


def _is_internal_ip(ip: str) -> bool:
    return any(ip.startswith(p) for p in INTERNAL_IP_PREFIXES)


def _is_suspicious_domain(domain: str) -> bool:
    suspicious_tlds = (".xyz", ".top", ".club", ".work", ".tk", ".ml", ".ga", ".cf", ".gq", ".buzz", ".pw")
    return any(domain.lower().endswith(tld) for tld in suspicious_tlds)


def extract_and_enrich_iocs(event: NormalizedEvent, db: Session):
    potential_iocs = set()

    if event.source_ip:
        potential_iocs.add((event.source_ip, "ip"))
    if event.destination_ip:
        potential_iocs.add((event.destination_ip, "ip"))
    if event.file_hash:
        h = event.file_hash
        if len(h) == 32:
            potential_iocs.add((h, "md5"))
        elif len(h) == 40:
            potential_iocs.add((h, "sha1"))
        elif len(h) == 64:
            potential_iocs.add((h, "sha256"))
        else:
            potential_iocs.add((h, "hash"))
    if event.domain:
        potential_iocs.add((event.domain, "domain"))
    if event.url:
        potential_iocs.add((event.url, "url"))
    if event.file_name:
        potential_iocs.add((event.file_name, "filename"))

    if event.command_line:
        cmd = event.command_line
        for ip in IP_REGEX.findall(cmd):
            if not ip.startswith("0.") and ip != "255.255.255.255":
                potential_iocs.add((ip, "ip"))
        for domain in DOMAIN_REGEX.findall(cmd):
            if "." in domain and len(domain) > 4:
                potential_iocs.add((domain, "domain"))
        for url in URL_REGEX.findall(cmd):
            potential_iocs.add((url, "url"))
        for h in MD5_REGEX.findall(cmd):
            potential_iocs.add((h, "md5"))
        for h in SHA256_REGEX.findall(cmd):
            potential_iocs.add((h, "sha256"))
        for f in FILE_REGEX.findall(cmd):
            potential_iocs.add((f, "filename"))

    for value, ioc_type in potential_iocs:
        if not value:
            continue
        ioc = db.query(IOC).filter(IOC.ioc_value == value).first()
        if not ioc:
            ioc = IOC(
                id=f"IOC-{uuid.uuid4().hex[:8].upper()}",
                ioc_type=ioc_type, ioc_value=value,
                related_events=[event.id], related_alerts=[]
            )
            db.add(ioc)
        else:
            if event.id not in (ioc.related_events or []):
                updated_events = list(ioc.related_events or [])
                updated_events.append(event.id)
                ioc.related_events = updated_events
                ioc.last_seen = datetime.utcnow()

        ti = db.query(ThreatIntelligence).filter(ThreatIntelligence.ioc_value == value).first()
        if not ti:
            reputation = "unknown"
            confidence = "low"
            if ioc_type == "ip":
                if _is_internal_ip(value):
                    reputation = "benign"
                    confidence = "high"
                elif value in ("1.1.1.1", "8.8.8.8", "8.8.4.4", "208.67.222.222"):
                    reputation = "benign"
                    confidence = "high"
            elif ioc_type == "domain":
                if _suspicious_domain(value):
                    reputation = "suspicious"
                    confidence = "medium"
            elif ioc_type in ("md5", "sha1", "sha256"):
                reputation = "unknown"
                confidence = "low"
            ti = ThreatIntelligence(
                ioc_value=value, provider="internal_heuristics",
                reputation=reputation, confidence=confidence, tags=[]
            )
            db.add(ti)

def _suspicious_domain(domain: str) -> bool:
    return _is_suspicious_domain(domain)
