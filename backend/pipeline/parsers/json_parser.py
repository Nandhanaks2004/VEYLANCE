import json
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser


class GenericJSONParser(BaseParser):
    """Parses JSON lines or JSON arrays."""

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        if isinstance(raw_data, list):
            return [self._normalize_fields(item) for item in raw_data if isinstance(item, dict)]

        if isinstance(raw_data, str):
            # Try to parse the entire string as a JSON array or object first
            try:
                parsed_data = json.loads(raw_data)
                if isinstance(parsed_data, list):
                    return [self._normalize_fields(item) for item in parsed_data if isinstance(item, dict)]
                if isinstance(parsed_data, dict):
                    return [self._normalize_fields(parsed_data)]
            except json.JSONDecodeError:
                pass

            # Fallback to line-by-line NDJSON parsing
            results = []
            for line in raw_data.strip().split("\n"):
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                    if isinstance(obj, dict):
                        results.append(self._normalize_fields(obj))
                except json.JSONDecodeError:
                    continue
            return results

        if isinstance(raw_data, dict):
            return [self._normalize_fields(raw_data)]

        return []

    def _normalize_fields(self, event: Dict[str, Any]) -> Dict[str, Any]:
        out = dict(event)
        if "winlog" in out:
            wl = out.pop("winlog")
            if isinstance(wl, dict):
                out.setdefault("event_id", wl.get("event_id"))
                out.setdefault("event_type", wl.get("channel"))
                out.setdefault("hostname", wl.get("computer_name"))
                out.setdefault("username", wl.get("user", {}).get("name") if isinstance(wl.get("user"), dict) else None)
                if "event_data" in wl and isinstance(wl["event_data"], dict):
                    ed = wl["event_data"]
                    out.setdefault("source_ip", ed.get("IpAddress") or ed.get("IpAddress"))
                    out.setdefault("process", ed.get("Image") or ed.get("NewProcessName"))
                    out.setdefault("parent_process", ed.get("ParentImage") or ed.get("ParentProcessName"))
                    out.setdefault("command_line", ed.get("CommandLine"))
                    out.setdefault("file_name", ed.get("TargetFilename") or ed.get("FileName"))
                    out.setdefault("domain", ed.get("QueryName"))
                    out.setdefault("destination_ip", ed.get("DestinationIp"))
                    out.setdefault("destination_port", ed.get("DestinationPort"))
        if "rule" in out and isinstance(out["rule"], dict):
            out.setdefault("severity", out["rule"].get("level"))
        return out
