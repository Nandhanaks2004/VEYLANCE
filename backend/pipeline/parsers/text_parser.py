import re
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser

IP_RE = re.compile(r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b')
HASH_RE = re.compile(r'\b[A-Fa-f0-9]{32}\b|\b[A-Fa-f0-9]{40}\b|\b[A-Fa-f0-9]{64}\b')
URL_RE = re.compile(r'https?://[^\s<>"\']+')
DOMAIN_RE = re.compile(r'\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b')


class TextParser(BaseParser):
    """Parses unstructured text/log lines, extracting any IOCs found."""

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        text = raw_data if isinstance(raw_data, str) else str(raw_data)
        results = []
        for line in text.strip().split("\n"):
            line = line.strip()
            if not line:
                continue
            event: Dict[str, Any] = {"raw_line": line}
            ips = IP_RE.findall(line)
            if len(ips) >= 2:
                event["source_ip"] = ips[0]
                event["destination_ip"] = ips[1]
            elif ips:
                event["source_ip"] = ips[0]
            hashes = HASH_RE.findall(line)
            if hashes:
                event["file_hash"] = hashes[0]
            urls = URL_RE.findall(line)
            if urls:
                event["url"] = urls[0]
            domains = DOMAIN_RE.findall(line)
            if domains:
                event["domain"] = domains[0]
            lower = line.lower()
            if "failed" in lower and ("login" in lower or "auth" in lower or "password" in lower):
                event["event_type"] = "authentication_failure"
            elif "success" in lower and ("login" in lower or "auth" in lower):
                event["event_type"] = "authentication_success"
            elif "powershell" in lower or "pwsh" in lower:
                event["event_type"] = "process_creation"
                event["process"] = "powershell.exe"
                event["command_line"] = line
            elif "process" in lower or "created" in lower:
                event["event_type"] = "process_creation"
            else:
                event["event_type"] = "log_entry"
            results.append(event)
        return results
