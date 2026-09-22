import re
import json
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser


class WindowsEventParser(BaseParser):
    """Parses Windows Event XML or JSON format."""

    EVENT_TYPE_MAP = {
        "4624": "authentication_success",
        "4625": "authentication_failure",
        "4634": "logoff",
        "4672": "privilege_escalation",
        "4688": "process_creation",
        "4689": "process_termination",
        "4720": "account_created",
        "4726": "account_deleted",
        "4732": "member_added_to_group",
        "4776": "credential_validation",
        "5140": "network_share_access",
        "5156": "network_connection",
    }

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        if isinstance(raw_data, dict):
            return [self._parse_event_dict(raw_data)]
        if isinstance(raw_data, str):
            try:
                obj = json.loads(raw_data)
                if isinstance(obj, dict):
                    return [self._parse_event_dict(obj)]
                if isinstance(obj, list):
                    return [self._parse_event_dict(i) for i in obj if isinstance(i, dict)]
            except json.JSONDecodeError:
                if "<Event" in raw_data or "<EventID" in raw_data:
                    return self._parse_xml(raw_data)
        return []

    def _parse_event_dict(self, event: Dict[str, Any]) -> Dict[str, Any]:
        out = dict(event)
        if "EventID" in out:
            eid = str(out["EventID"])
            out.setdefault("event_type", self.EVENT_TYPE_MAP.get(eid, f"windows_event_{eid}"))
            out.setdefault("event_id", eid)
        if "System" in out and isinstance(out["System"], dict):
            sys_data = out.pop("System")
            out.setdefault("event_id", str(sys_data.get("EventID", "")))
            out.setdefault("hostname", sys_data.get("Computer"))
            out.setdefault("timestamp", sys_data.get("TimeCreated", {}).get("SystemTime") if isinstance(sys_data.get("TimeCreated"), dict) else None)
            eid = str(out.get("event_id", ""))
            out.setdefault("event_type", self.EVENT_TYPE_MAP.get(eid, f"windows_event_{eid}"))
        if "EventData" in out and isinstance(out["EventData"], dict):
            ed = out.pop("EventData")
            for key, val in ed.items():
                if val and isinstance(val, str) and val.strip():
                    if key in ("TargetUserName", "SubjectUserName", "AccountName") and "username" not in out:
                        out["username"] = val
                    elif key in ("IpAddress", "IpAddress") and "source_ip" not in out and val != "-":
                        out["source_ip"] = val
                    elif key == "NewProcessName" and "process" not in out:
                        out["process"] = val
                    elif key == "ParentProcessName" and "parent_process" not in out:
                        out["parent_process"] = val
                    elif key == "CommandLine" and "command_line" not in out:
                        out["command_line"] = val
                    elif key == "TargetFileName" and "file_name" not in out:
                        out["file_name"] = val
                    elif key == "Computer" and "hostname" not in out:
                        out["hostname"] = val
                    elif key == "LmPackageName" and "process" not in out:
                        pass
                    elif key == "WorkstationName" and "hostname" not in out:
                        out["hostname"] = val
        return out

    def _parse_xml(self, text: str) -> List[Dict[str, Any]]:
        results = []
        for match in re.finditer(r'<Event[^>]*>(.*?)</Event>', text, re.DOTALL):
            xml_str = match.group(0)
            event: Dict[str, Any] = {}
            sys_match = re.search(r'<System>(.*?)</System>', xml_str, re.DOTALL)
            if sys_match:
                sys_xml = sys_match.group(1)
                eid_m = re.search(r'<EventID>(\d+)</EventID>', sys_xml)
                if eid_m:
                    eid = eid_m.group(1)
                    event["event_id"] = eid
                    event["event_type"] = self.EVENT_TYPE_MAP.get(eid, f"windows_event_{eid}")
                comp_m = re.search(r'<Computer>([^<]+)</Computer>', sys_xml)
                if comp_m:
                    event["hostname"] = comp_m.group(1)
                time_m = re.search(r'<TimeCreated[^>]+SystemTime="([^"]+)"', sys_xml)
                if time_m:
                    event["timestamp"] = time_m.group(1)
            data_match = re.search(r'<EventData>(.*?)</EventData>', xml_str, re.DOTALL)
            if data_match:
                data_xml = data_match.group(1)
                for field_match in re.finditer(r'<Data Name="([^"]+)">([^<]*)</Data>', data_xml):
                    name, val = field_match.group(1), field_match.group(2)
                    if not val.strip():
                        continue
                    if name in ("TargetUserName", "SubjectUserName", "AccountName") and "username" not in event:
                        event["username"] = val
                    elif name == "IpAddress" and val != "-" and "source_ip" not in event:
                        event["source_ip"] = val
                    elif name == "NewProcessName" and "process" not in event:
                        event["process"] = val
                    elif name == "ParentProcessName" and "parent_process" not in event:
                        event["parent_process"] = val
                    elif name == "CommandLine" and "command_line" not in event:
                        event["command_line"] = val
                    elif name == "TargetFileName" and "file_name" not in event:
                        event["file_name"] = val
            if event:
                results.append(event)
        return results
