from datetime import datetime
from typing import Dict, Any

class CEMNormalizer:
    @staticmethod
    def normalize(raw_data: Dict[str, Any], source: str) -> Dict[str, Any]:
        """
        Maps diverse input formats into the Unified Common Event Model (CEM).
        """
        # Unwrap Sysmon/Wazuh wrappers if they exist
        if "Event" in raw_data and "System" in raw_data["Event"]:
            sys = raw_data["Event"]["System"]
            data_ext = raw_data["Event"].get("EventData", {})
            raw_data = {**raw_data, **sys, **data_ext}
            
        if "rule" in raw_data and "data" in raw_data:
            rule = raw_data["rule"]
            data_ext = raw_data["data"]
            agent = raw_data.get("agent", {})
            raw_data = {**raw_data, **rule, **data_ext, "hostname": agent.get("name", "-")}

        # --- 1. Timestamp ---
        event_time_str = raw_data.get("EventTime") or raw_data.get("timestamp") or raw_data.get("TimeCreated") or raw_data.get("@timestamp")
        timestamp = datetime.utcnow()
        
        # Handle Sysmon TimeCreated dict structure if present
        if isinstance(event_time_str, dict) and "@SystemTime" in event_time_str:
            event_time_str = event_time_str["@SystemTime"]
            
        if event_time_str:
            try:
                # Handle standard ISO / basic formats
                timestamp = datetime.fromisoformat(str(event_time_str).replace("Z", "+00:00"))
            except ValueError:
                pass
                
        # --- 2. Event Type ---
        event_type = raw_data.get("event_type") or raw_data.get("action") or raw_data.get("EventID") or raw_data.get("Task") or "unknown"
        event_id = str(raw_data.get("EventID") or raw_data.get("event_id") or "0")
        
        # Standardize Event Types
        if str(event_id) == "4625":
            event_type = "auth_fail"
        elif str(event_id) == "4624":
            event_type = "auth_success"
        elif str(event_id) == "4672":
            event_type = "special_privilege"
        elif str(event_id) == "1":
            event_type = "process_creation"
        elif str(event_id) == "3":
            event_type = "network_conn"
        elif str(event_id) == "11":
            event_type = "file_creation"
            
        # VPN standardizations
        if "action" in raw_data and "Source_Country" in raw_data:
            action = str(raw_data.get("action", "")).lower()
            event_type = f"vpn_{action}"
            
        # --- 3. Username ---
        username = raw_data.get("UserName") or raw_data.get("TargetUserName") or raw_data.get("SubjectUserName") or raw_data.get("user") or raw_data.get("username") or "-"
        if username and "\\" in str(username):
            username = str(username).split("\\")[-1]

        # --- 4. Hostname ---
        hostname = raw_data.get("Computer") or raw_data.get("hostname") or raw_data.get("host") or raw_data.get("WorkstationName") or "-"
        # Check wazuh agent struct
        if not hostname or hostname == "-":
            agent = raw_data.get("agent")
            if isinstance(agent, dict):
                hostname = agent.get("name", "-")

        # --- 5. IP Addresses ---
        source_ip = raw_data.get("SourceIp") or raw_data.get("Source_ip") or raw_data.get("IpAddress") or raw_data.get("source_ip") or raw_data.get("src_ip") or "-"
        destination_ip = raw_data.get("DestinationIp") or raw_data.get("dest_ip") or raw_data.get("destination_ip") or raw_data.get("dstip") or "-"

        if not source_ip or source_ip == "-":
            data_block = raw_data.get("data")
            if isinstance(data_block, dict):
                source_ip = data_block.get("srcip", "-")
                destination_ip = data_block.get("dstip", destination_ip)

        # --- 6. Process / Command Line ---
        process = raw_data.get("Image") or raw_data.get("NewProcessName") or raw_data.get("process") or raw_data.get("process_name") or "-"
        command_line = raw_data.get("CommandLine") or raw_data.get("command_line") or raw_data.get("command") or "-"

        # Specialized VPN message mapping
        if "action" in raw_data and "Source_Country" in raw_data:
            action = raw_data.get("action", "network_session")
            country = raw_data.get("Source_Country") or raw_data.get("country") or "Unknown"
            state = raw_data.get("source_state") or "-"
            protocol = raw_data.get("protocol") or "tcp"
            port = raw_data.get("port") or 443
            process = "vpn_service"
            command_line = f"VPN {str(action).upper()} via {protocol}/{port} [{country}, {state}]"
            hostname = f"VPN-GW-{country[:2].upper()}" if country != "Unknown" else "VPN-GATEWAY"
            if source_ip != "-":
                destination_ip = "10.0.0.1"

        # Output Normalized Dictionary matching our DB Model
        normalized = {
            "timestamp": timestamp,
            "source": source,
            "event_type": event_type,
            "event_id": event_id,
            "username": username,
            "hostname": hostname,
            "source_ip": source_ip,
            "destination_ip": destination_ip,
            "process": process,
            "command_line": command_line,
            "raw_data": raw_data,
            # Pass along optional fields if they exist
            "severity": raw_data.get("severity") or (raw_data.get("rule", {}).get("level") if isinstance(raw_data.get("rule"), dict) else None),
            "parent_process": raw_data.get("ParentImage") or raw_data.get("parent_process"),
            "file_name": raw_data.get("TargetFilename") or raw_data.get("file_name"),
            "file_hash": raw_data.get("file_hash"),
            "domain": raw_data.get("domain")
        }
        return normalized
