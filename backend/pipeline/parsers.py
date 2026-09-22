import json
import csv
from typing import List, Dict, Any, Type
import io

class BaseParser:
    def parse(self, content: str) -> List[Dict[str, Any]]:
        raise NotImplementedError()

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        """Base normalization logic."""
        return event

class GenericJSONParser(BaseParser):
    def parse(self, content: str) -> List[Dict[str, Any]]:
        records = []
        lines = content.strip().splitlines()
        
        # Check if file is NDJSON (line-by-line JSON)
        if len(lines) > 1 and lines[0].strip().startswith("{") and lines[0].strip().endswith("}"):
            for line in lines:
                line_str = line.strip()
                if not line_str:
                    continue
                try:
                    records.append(json.loads(line_str))
                except Exception:
                    continue
            return records

        # Fallback to standard JSON array
        try:
            data = json.loads(content)
            if isinstance(data, list):
                return data
            return [data]
        except Exception:
            pass

        return records

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        from datetime import datetime
        # Check if it looks like a VPN log
        if "UserName" in event or "Source_ip" in event or "action" in event or "country" in event:
            username = event.get("UserName") or event.get("username") or event.get("user") or "-"
            source_ip = event.get("Source_ip") or event.get("source_ip") or event.get("ip") or "-"
            event_time_str = event.get("EventTime") or event.get("timestamp")
            
            timestamp = datetime.utcnow()
            if event_time_str:
                try:
                    timestamp = datetime.fromisoformat(str(event_time_str).replace("Z", ""))
                except Exception:
                    pass

            action = event.get("action", "network_session")
            country = event.get("Source_Country") or event.get("country") or "Unknown"
            state = event.get("source_state") or "-"
            protocol = event.get("protocol") or "tcp"
            port = event.get("port") or 443
            
            event_type = f"vpn_{action}"
            command_summary = f"VPN {action.upper()} via {protocol}/{port} [{country}, {state}]"

            return {
                "timestamp": timestamp.isoformat(),
                "source": "vpn_gateway",
                "event_type": event_type,
                "event_id_code": str(port),
                "username": username,
                "hostname": f"VPN-GW-{country[:2].upper()}" if country != "Unknown" else "VPN-GATEWAY",
                "source_ip": source_ip,
                "destination_ip": "10.0.0.1",
                "process": "vpn_service",
                "command_line": command_summary,
                "severity": "LOW" if country == "United States" else "HIGH",
                "raw_event": event
            }
            
        # Fallback to basic extraction
        return {
            "timestamp": event.get("timestamp") or "",
            "source": source,
            "event_type": event.get("event_type", "json_event"),
            "event_id_code": str(event.get("event_id", "0")),
            "hostname": event.get("hostname") or event.get("host", ""),
            "source_ip": event.get("source_ip") or event.get("src_ip", ""),
            "destination_ip": event.get("destination_ip") or event.get("dst_ip", ""),
            "username": event.get("username") or event.get("user", ""),
            "process": event.get("process") or event.get("process_name", ""),
            "command_line": event.get("command_line") or event.get("cmdline", ""),
            "raw_event": event
        }

class SysmonParser(BaseParser):
    def parse(self, content: str) -> List[Dict[str, Any]]:
        parser = GenericJSONParser()
        return parser.parse(content)

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        event_data = event.get("Event", event)
        sys_data = event_data.get("System", {})
        event_data_ext = event_data.get("EventData", {})
        
        event_id = str(sys_data.get("EventID", 0))
        
        event_type = f"sysmon_event_{event_id}"
        if event_id == "4625":
            event_type = "failed_login"
        elif event_id == "4624":
            event_type = "successful_login"
        elif event_id == "1":
            event_type = "process_creation"
        elif event_id == "3":
            event_type = "network_connection"
        elif event_id == "11":
            event_type = "file_creation"
            
        normalized = {
            "timestamp": sys_data.get("TimeCreated", {}).get("@SystemTime", ""),
            "source": source,
            "event_type": event_type,
            "event_id_code": event_id,
            "hostname": sys_data.get("Computer", "") or sys_data.get("WorkstationName", ""),
            "process": event_data_ext.get("Image", ""),
            "parent_process": event_data_ext.get("ParentImage", ""),
            "command_line": event_data_ext.get("CommandLine", ""),
            "username": event_data_ext.get("User", "") or event_data_ext.get("TargetUserName", "") or event_data_ext.get("SubjectUserName", ""),
            "source_ip": event_data_ext.get("SourceIp", "") or event_data_ext.get("IpAddress", ""),
            "destination_ip": event_data_ext.get("DestinationIp", ""),
            "source_port": event_data_ext.get("SourcePort", ""),
            "destination_port": event_data_ext.get("DestinationPort", ""),
            "file_name": event_data_ext.get("TargetFilename", ""),
            "raw_event": event
        }
        return normalized

class WazuhParser(BaseParser):
    def parse(self, content: str) -> List[Dict[str, Any]]:
        parser = GenericJSONParser()
        return parser.parse(content)

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        agent = event.get("agent", {})
        rule = event.get("rule", {})
        data = event.get("data", {})
        
        normalized = {
            "timestamp": event.get("timestamp", ""),
            "source": source,
            "event_type": rule.get("description", "wazuh_event"),
            "event_id_code": str(rule.get("id", "0")),
            "hostname": agent.get("name", ""),
            "source_ip": data.get("srcip", ""),
            "destination_ip": data.get("dstip", ""),
            "source_port": data.get("srcport", ""),
            "destination_port": data.get("dstport", ""),
            "username": data.get("user", ""),
            "severity": rule.get("level", 0),
            "raw_event": event
        }
        return normalized

class CSVParser(BaseParser):
    def parse(self, content: str) -> List[Dict[str, Any]]:
        events = []
        try:
            f = io.StringIO(content)
            reader = csv.DictReader(f)
            for row in reader:
                events.append(dict(row))
        except Exception:
            pass
        return events

    def normalize(self, event: Dict[str, Any], source: str) -> Dict[str, Any]:
        normalized = {
            "timestamp": event.get("timestamp") or event.get("time") or "",
            "source": source,
            "event_type": event.get("event_type", "csv_event"),
            "event_id_code": str(event.get("event_id", "0")),
            "hostname": event.get("hostname") or event.get("host", ""),
            "source_ip": event.get("source_ip") or event.get("src_ip", ""),
            "destination_ip": event.get("destination_ip") or event.get("dst_ip", ""),
            "username": event.get("username") or event.get("user", ""),
            "process": event.get("process") or event.get("process_name", ""),
            "command_line": event.get("command_line") or event.get("cmdline", ""),
            "raw_event": event
        }
        return normalized

def detect_source_type(content: str, filename: str) -> str:
    filename_lower = filename.lower()
    if "sysmon" in filename_lower:
        return "sysmon"
    if "wazuh" in filename_lower:
        return "wazuh"
    if filename_lower.endswith(".csv"):
        return "csv"
    
    # Simple content sniffing
    content_start = content[:1000].lower()
    if '"agent":' in content_start and '"rule":' in content_start:
        return "wazuh"
    if '"eventid":' in content_start and '"system":' in content_start:
        return "sysmon"
        
    return "json"

def get_parser(source_type: str) -> BaseParser:
    source_type = source_type.lower()
    if source_type == "sysmon":
        return SysmonParser()
    if source_type == "wazuh":
        return WazuhParser()
    if source_type == "csv":
        return CSVParser()
    return GenericJSONParser()
