import json
import re
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser


class SysmonParser(BaseParser):
    """Parses Sysmon events (JSON with winlog or XML)."""

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        if isinstance(raw_data, str):
            try:
                obj = json.loads(raw_data)
                return self._parse_obj(obj)
            except json.JSONDecodeError:
                return self._parse_xml(raw_data)
        if isinstance(raw_data, dict):
            return self._parse_obj(raw_data)
        if isinstance(raw_data, list):
            results = []
            for item in raw_data:
                results.extend(self.parse(item))
            return results
        return []

    def _parse_obj(self, obj: Dict[str, Any]) -> List[Dict[str, Any]]:
        out = dict(obj)
        if "winlog" in out:
            wl = out.pop("winlog")
            if isinstance(wl, dict):
                out["event_id"] = wl.get("event_id")
                out["event_type"] = f"sysmon_{wl.get('event_id', 'unknown')}"
                out["hostname"] = wl.get("computer_name")
                user = wl.get("user", {})
                if isinstance(user, dict):
                    out["username"] = user.get("name")
                if "event_data" in wl and isinstance(wl["event_data"], dict):
                    ed = wl["event_data"]
                    out["process"] = ed.get("Image") or ed.get("NewProcessName")
                    out["parent_process"] = ed.get("ParentImage") or ed.get("ParentProcessName")
                    out["command_line"] = ed.get("CommandLine")
                    out["file_name"] = ed.get("TargetFilename") or ed.get("FileName")
                    out["file_hash"] = ed.get("Hashes")
                    out["source_ip"] = ed.get("SourceIp") or ed.get("IpAddress")
                    out["destination_ip"] = ed.get("DestinationIp")
                    out["destination_port"] = ed.get("DestinationPort")
                    out["domain"] = ed.get("QueryName")
                    out["source_port"] = ed.get("SourcePort")
        return [out] if out else []

    def _parse_xml(self, text: str) -> List[Dict[str, Any]]:
        results = []
        for match in re.finditer(r'<Event[^>]*>(.*?)</Event>', text, re.DOTALL):
            xml_str = match.group(0)
            event: Dict[str, Any] = {}
            system_match = re.search(r'<System>(.*?)</System>', xml_str, re.DOTALL)
            if system_match:
                sys_xml = system_match.group(1)
                event_id_m = re.search(r'<EventID>(\d+)</EventID>', sys_xml)
                if event_id_m:
                    event["event_id"] = int(event_id_m.group(1))
                    event["event_type"] = f"sysmon_{event_id_m.group(1)}"
                computer_m = re.search(r'<Computer>([^<]+)</Computer>', sys_xml)
                if computer_m:
                    event["hostname"] = computer_m.group(1)
                time_m = re.search(r'<TimeCreated[^>]+SystemTime="([^"]+)"', sys_xml)
                if time_m:
                    event["timestamp"] = time_m.group(1)
            data_match = re.search(r'<EventData>(.*?)</EventData>', xml_str, re.DOTALL)
            if data_match:
                data_xml = data_match.group(1)
                for field in ["Image", "ParentImage", "CommandLine", "TargetFilename", "FileName",
                              "SourceIp", "DestinationIp", "DestinationPort", "QueryName", "Hashes",
                              "User", "SourcePort"]:
                    m = re.search(rf'<Data Name="{field}">([^<]*)</Data>', data_xml)
                    if m:
                        val = m.group(1)
                        if field == "Image":
                            event["process"] = val
                        elif field == "ParentImage":
                            event["parent_process"] = val
                        elif field == "CommandLine":
                            event["command_line"] = val
                        elif field in ("TargetFilename", "FileName"):
                            event["file_name"] = val
                        elif field == "SourceIp":
                            event["source_ip"] = val
                        elif field == "DestinationIp":
                            event["destination_ip"] = val
                        elif field == "DestinationPort":
                            event["destination_port"] = val
                        elif field == "SourcePort":
                            event["source_port"] = val
                        elif field == "QueryName":
                            event["domain"] = val
                        elif field == "Hashes":
                            event["file_hash"] = val
                        elif field == "User":
                            event["username"] = val
            if event:
                results.append(event)
        return results
