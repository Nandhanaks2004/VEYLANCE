import uuid
from datetime import datetime
from typing import Dict, Any, List, Tuple
from sqlalchemy.orm import Session
from backend.models.events import RawEvent, NormalizedEvent
from backend.pipeline.parsers import get_parser, detect_source_type
from backend.ingestion.normalizer import CEMNormalizer
from datetime import datetime, date

def make_serializable(d: Any) -> Any:
    if isinstance(d, dict):
        return {k: make_serializable(v) for k, v in d.items()}
    elif isinstance(d, list):
        return [make_serializable(i) for i in d]
    elif isinstance(d, (datetime, date)):
        return d.isoformat()
    return d


def parse_and_normalize_event(raw_data: Dict[str, Any], source: str, db: Session) -> NormalizedEvent:
    # Run through unified CEM Normalizer
    norm_dict = CEMNormalizer.normalize(raw_data, source)
    
    raw_id = f"EVT-{uuid.uuid4().hex[:8].upper()}"
    event_timestamp = norm_dict["timestamp"]

    raw_event = RawEvent(
        id=raw_id, source=source, event_timestamp=event_timestamp, raw_data=make_serializable(raw_data)
    )
    db.add(raw_event)

    norm_event = NormalizedEvent(
        id=raw_id, raw_event_id=raw_id, timestamp=event_timestamp, source=source,
        event_type=norm_dict["event_type"],
        event_id=str(norm_dict["event_id"]),
        username=norm_dict["username"],
        hostname=norm_dict["hostname"],
        source_ip=norm_dict["source_ip"],
        destination_ip=norm_dict["destination_ip"],
        process=norm_dict["process"],
        parent_process=norm_dict.get("parent_process"),
        command_line=norm_dict["command_line"],
        file_name=norm_dict.get("file_name"),
        file_hash=norm_dict.get("file_hash"),
        domain=norm_dict.get("domain"),
        severity=norm_dict.get("severity"),
    )
    db.add(norm_event)
    return norm_event


def parse_file_content(content: str, filename: str, source_type: str = None) -> Tuple[List[Dict[str, Any]], str]:
    """Parse file content into normalized event dicts. Returns (events, detected_source)."""
    if not source_type:
        source_type = detect_source_type(content, filename)
    parser = get_parser(source_type)
    events = parser.parse(content)
    normalized = [CEMNormalizer.normalize(e, source_type) for e in events]
    return normalized, source_type


def ingest_batch(events: List[Dict[str, Any]], source: str, db: Session) -> Dict[str, Any]:
    """Ingest a batch of pre-normalized event dicts. Returns stats."""
    from backend.services.detection import run_detection_engine
    from backend.services.ioc_extractor import extract_and_enrich_iocs

    stats = {"total": len(events), "parsed": 0, "failed": 0, "normalized": 0, "alerts_generated": 0}
    for event_data in events:
        try:
            norm = parse_and_normalize_event(event_data, source, db)
            stats["parsed"] += 1
            stats["normalized"] += 1
            alert = run_detection_engine(event=norm, db=db)
            extract_and_enrich_iocs(event=norm, db=db)
            if alert:
                stats["alerts_generated"] += 1
        except Exception:
            stats["failed"] += 1
    db.commit()
    return stats


def ingest_file(content: str, filename: str, source_type: str = None, db: Session = None) -> Dict[str, Any]:
    """Parse file content, ingest all events, return stats."""
    normalized_events, detected_source = parse_file_content(content, filename, source_type)
    stats = {"total_records": len(normalized_events), "parsed": 0, "failed": 0, "normalized": 0,
             "alerts_generated": 0, "source_type": detected_source, "filename": filename}
    if not db:
        return stats
    from backend.services.detection import run_detection_engine
    from backend.services.ioc_extractor import extract_and_enrich_iocs
    events_ingested = []
    alerts_generated_list = []
    
    for event_dict in normalized_events:
        try:
            # ID must always be unique, event_id is the Windows Event ID code (e.g. 4625)
            raw_id = f"EVT-{uuid.uuid4().hex[:12].upper()}"
            ts = event_dict.get("timestamp", datetime.utcnow())
            if isinstance(ts, str):
                try:
                    ts = datetime.fromisoformat(ts.replace("Z", "+00:00"))
                except ValueError:
                    ts = datetime.utcnow()

            raw_event = RawEvent(
                id=raw_id, 
                source=detected_source, 
                event_timestamp=ts, 
                raw_data=make_serializable(event_dict.get("raw_data", event_dict))
            )
            db.add(raw_event)

            norm = NormalizedEvent(
                id=raw_id, raw_event_id=raw_id, timestamp=ts, source=detected_source,
                event_type=event_dict.get("event_type", "unknown"),
                event_id=str(event_dict.get("event_id", "0")),
                username=event_dict.get("username"),
                hostname=event_dict.get("hostname"),
                source_ip=event_dict.get("source_ip"),
                destination_ip=event_dict.get("destination_ip"),
                source_port=event_dict.get("source_port"),
                destination_port=event_dict.get("destination_port"),
                process=event_dict.get("process"),
                parent_process=event_dict.get("parent_process"),
                command_line=event_dict.get("command_line"),
                file_name=event_dict.get("file_name"),
                file_hash=event_dict.get("file_hash"),
                domain=event_dict.get("domain"),
                url=event_dict.get("url"),
                severity=event_dict.get("severity"),
            )
            db.add(norm)
            db.flush()
            
            events_ingested.append({
                "id": norm.id,
                "timestamp": norm.timestamp.isoformat() if norm.timestamp else "",
                "event_type": norm.event_type or "system_event",
                "source": norm.source or "sysmon",
                "source_ip": norm.source_ip or "-",
                "hostname": norm.hostname or "-",
                "username": norm.username or "-",
                "process": norm.process or "-",
                "command_line": norm.command_line or norm.process or "-",
                "raw_event": norm.raw_event_id or ""
            })
            
            alert = run_detection_engine(event=norm, db=db)
            extract_and_enrich_iocs(event=norm, db=db)
            stats["parsed"] += 1
            stats["normalized"] += 1
            if alert:
                db.refresh(alert)
                from backend.schemas.cases import AlertSchema
                alerts_generated_list.append(AlertSchema.model_validate(alert).model_dump(mode="json"))
                stats["alerts_generated"] += 1
        except Exception:
            db.rollback()
            stats["failed"] += 1
    
    try:
        db.commit()
    except Exception:
        db.rollback()
    return {"stats": stats, "events": events_ingested, "alerts": alerts_generated_list}
