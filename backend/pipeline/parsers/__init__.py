from backend.pipeline.parsers.base import BaseParser
from backend.pipeline.parsers.json_parser import GenericJSONParser
from backend.pipeline.parsers.csv_parser import CSVParser
from backend.pipeline.parsers.text_parser import TextParser
from backend.pipeline.parsers.sysmon_parser import SysmonParser
from backend.pipeline.parsers.wazuh_parser import WazuhParser
from backend.pipeline.parsers.windows_parser import WindowsEventParser

PARSERS = {
    "json": GenericJSONParser,
    "csv": CSVParser,
    "txt": TextParser,
    "sysmon": SysmonParser,
    "wazuh": WazuhParser,
    "windows_event": WindowsEventParser,
}

def get_parser(source_type: str) -> BaseParser:
    parser_cls = PARSERS.get(source_type, GenericJSONParser)
    return parser_cls()

def detect_source_type(raw_text: str, filename: str = "") -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "csv":
        return "csv"
    if ext in ("log", "txt"):
        stripped = raw_text.strip()
        if stripped.startswith("{"):
            try:
                import json
                json.loads(stripped.split("\n")[0])
                return "json"
            except Exception:
                pass
        if "<Event xmlns" in stripped or "<System>" in stripped:
            return "windows_event"
        if '"winlog"' in stripped or '"rule"' in stripped:
            return "wazuh"
        if '"EventID"' in stripped or '"Channel"' in stripped:
            return "sysmon"
        return "txt"
    if ext == "json":
        return "json"
    stripped = raw_text.strip()
    if stripped.startswith("[") or stripped.startswith("{"):
        return "json"
    if stripped.startswith("<?xml") or "<Event" in stripped[:500]:
        return "windows_event"
    return "json"
