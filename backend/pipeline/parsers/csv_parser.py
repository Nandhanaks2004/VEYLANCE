import csv
import io
from typing import List, Dict, Any
from backend.pipeline.parsers.base import BaseParser


class CSVParser(BaseParser):
    """Parses CSV data with header detection."""

    def parse(self, raw_data: Any) -> List[Dict[str, Any]]:
        text = raw_data if isinstance(raw_data, str) else str(raw_data)
        results = []
        try:
            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                normalized = {}
                for k, v in row.items():
                    if k:
                        normalized[k.strip()] = v.strip() if isinstance(v, str) else v
                results.append(self._map_fields(normalized))
        except Exception:
            pass
        return results

    def _map_fields(self, row: Dict[str, Any]) -> Dict[str, Any]:
        mapping = {
            "timestamp": ["timestamp", "time", "date", "@timestamp", "datetime"],
            "event_type": ["event_type", "type", "log_type", "category"],
            "username": ["username", "user", "src_user", "account"],
            "hostname": ["hostname", "host", "computer", "dest_host", "endpoint"],
            "source_ip": ["source_ip", "src_ip", "src", "sourceaddress", "source_addr"],
            "destination_ip": ["destination_ip", "dst_ip", "dst", "destaddress", "dest_addr"],
            "source_port": ["source_port", "src_port", "sport"],
            "destination_port": ["destination_port", "dst_port", "dport"],
            "process": ["process", "process_name", "image", "proc"],
            "parent_process": ["parent_process", "parent_image", "parent_process_name"],
            "command_line": ["command_line", "cmdline", "command", "process_command_line"],
            "file_name": ["file_name", "filename", "file", "target_filename"],
            "file_hash": ["file_hash", "hash", "sha256", "md5", "hashes"],
            "domain": ["domain", "query", "query_name", "dns_query"],
            "severity": ["severity", "level", "priority"],
        }
        out = {}
        for target_field, candidates in mapping.items():
            for c in candidates:
                if c.lower() in {k.lower(): k for k in row}:
                    val = row.get(c) or row.get(list({k.lower(): k for k in row}[c.lower()])[0] if isinstance(list({k.lower(): k for k in row}.values())[0], str) else c)
                    if val is not None:
                        out[target_field] = val
                        break
        for k, v in row.items():
            if k and k not in out:
                out[k] = v
        return out
