from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from datetime import datetime
import uuid


class BaseParser(ABC):
    """Base class for all event parsers. Each parser converts raw input into a list of normalized event dicts."""

    @abstractmethod
    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        """Parse raw data and return list of normalized event dicts."""
        pass

    def _make_event_id(self) -> str:
        return f"EVT-{uuid.uuid4().hex[:8].upper()}"

    def _parse_timestamp(self, ts) -> datetime:
        if isinstance(ts, datetime):
            return ts
        if isinstance(ts, (int, float)):
            try:
                return datetime.utcfromtimestamp(ts if ts < 1e12 else ts / 1000)
            except Exception:
                return datetime.utcnow()
        if isinstance(ts, str):
            try:
                return datetime.fromisoformat(ts.replace("Z", "+00:00"))
            except Exception:
                pass
        return datetime.utcnow()

    def _safe_str(self, val) -> Optional[str]:
        if val is None:
            return None
        s = str(val).strip()
        return s if s else None

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        """Produce a normalized event dict from a parsed event dict."""
        return {
            "event_id": self._make_event_id(),
            "timestamp": self._parse_timestamp(
                event.get("timestamp") or event.get("@timestamp") or event.get("time")
            ),
            "source": source,
            "event_type": event.get("event_type") or event.get("EventID") or "unknown",
            "event_id_code": str(event.get("event_id") or event.get("EventID") or "0"),
            "username": event.get("username") or event.get("user") or event.get("TargetUserName") or event.get("SubjectUserName"),
            "hostname": event.get("hostname") or event.get("host") or event.get("Computer") or event.get("agent", {}).get("name") if isinstance(event.get("agent"), dict) else event.get("hostname"),
            "source_ip": event.get("source_ip") or event.get("srcip") or event.get("IpAddress") or event.get("src_addr"),
            "destination_ip": event.get("destination_ip") or event.get("dstip") or event.get("DestinationIp"),
            "source_port": event.get("source_port") or event.get("srcport"),
            "destination_port": event.get("destination_port") or event.get("dstport") or event.get("DestinationPort"),
            "process": event.get("process") or event.get("process_name") or event.get("Image") or event.get("ProcessName"),
            "parent_process": event.get("parent_process") or event.get("ParentImage") or event.get("ParentProcessName"),
            "command_line": event.get("command_line") or event.get("CommandLine"),
            "file_name": event.get("file_name") or event.get("FileName") or event.get("TargetFilename"),
            "file_hash": event.get("file_hash") or event.get("Hashes"),
            "domain": event.get("domain") or event.get("QueryName") or event.get("query"),
            "url": event.get("url") or event.get("Url"),
            "severity": event.get("severity") or event.get("rule", {}).get("level") if isinstance(event.get("rule"), dict) else event.get("severity"),
            "raw_event": event,
        }
