import json
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser


class WazuhParser(BaseParser):
    """Parses Wazuh alert/event format."""

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        if isinstance(raw_data, list):
            return [self._parse_event(item) for item in raw_data if isinstance(item, dict)]
        if isinstance(raw_data, dict):
            return [self._parse_event(raw_data)]
        if isinstance(raw_data, str):
            results = []
            for line in raw_data.strip().split("\n"):
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                    if isinstance(obj, dict):
                        results.append(self._parse_event(obj))
                except json.JSONDecodeError:
                    continue
            return results
        return []

    def _parse_event(self, event: Dict[str, Any]) -> Dict[str, Any]:
        out = dict(event)
        rule = out.get("rule", {})
        if isinstance(rule, dict):
            out.setdefault("severity", rule.get("level"))
            out.setdefault("event_type", rule.get("groups", [None])[0] if isinstance(rule.get("groups"), list) and rule.get("groups") else None)
        agent = out.get("agent", {})
        if isinstance(agent, dict):
            out.setdefault("hostname", agent.get("name"))
            out.setdefault("source_ip", agent.get("ip"))
        data = out.get("data", {})
        if isinstance(data, dict):
            out.setdefault("process", data.get("process") or data.get("process_name"))
            out.setdefault("command_line", data.get("command_line") or data.get("cmdline"))
            out.setdefault("file_name", data.get("file") or data.get("filename"))
            out.setdefault("file_hash", data.get("hash") or data.get("md5") or data.get("sha256"))
            out.setdefault("username", data.get("user") or data.get("srcuser"))
            out.setdefault("destination_ip", data.get("dstip") or data.get("dest_ip"))
            out.setdefault("destination_port", data.get("dstport"))
            out.setdefault("domain", data.get("domain") or data.get("query"))
            out.setdefault("url", data.get("url"))
        out.setdefault("timestamp", out.get("@timestamp") or out.get("timestamp"))
        return out
