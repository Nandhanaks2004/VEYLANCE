import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Dict, Any
from backend.core.database import get_db
from backend.pipeline.parser import ingest_file

router = APIRouter()

SCENARIO_A = """[
  {"timestamp": "2026-09-21T10:00:00Z", "event_type": "auth_fail", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4625"},
  {"timestamp": "2026-09-21T10:01:00Z", "event_type": "auth_fail", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4625"},
  {"timestamp": "2026-09-21T10:02:00Z", "event_type": "auth_fail", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4625"},
  {"timestamp": "2026-09-21T10:03:00Z", "event_type": "auth_fail", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4625"},
  {"timestamp": "2026-09-21T10:04:00Z", "event_type": "auth_fail", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4625"},
  {"timestamp": "2026-09-21T10:05:00Z", "event_type": "auth_success", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "event_id": "4624"},
  {"timestamp": "2026-09-21T10:06:00Z", "event_type": "process_creation", "username": "admin", "hostname": "WIN-SOC-01", "process": "powershell.exe", "command_line": "powershell.exe -enc JABzAD0ATgBlAHcALQBPAGIAagBlAGMAdAAgAEkATwAuAE0AZQBtAG8AcgB5AFMAdAByAGUAYQBtACgAWwBDAG8AbgB2AGUAcgB0AF0AOgA6AEYAcgBvAG0AQgBhAHMAZQA2ADQAUwB0AHIAaQBuAGcAKAAiAEgA...", "event_id": "1"},
  {"timestamp": "2026-09-21T10:07:00Z", "event_type": "file_creation", "username": "admin", "hostname": "WIN-SOC-01", "file_name": "C:\\\\Windows\\\\Temp\\\\payload.exe", "event_id": "11"},
  {"timestamp": "2026-09-21T10:08:00Z", "event_type": "network_conn", "username": "admin", "hostname": "WIN-SOC-01", "source_ip": "10.0.0.100", "destination_ip": "185.110.200.12", "destination_port": "443", "process": "payload.exe", "event_id": "3"}
]"""

SCENARIO_B = """
{"UserName": "m.john", "Source_ip": "12.34.56.78", "action": "built", "Source_Country": "United States", "source_state": "NY", "port": 443}
{"UserName": "m.john", "Source_ip": "12.34.56.78", "action": "teardown", "Source_Country": "United States", "source_state": "NY", "port": 443}
{"UserName": "m.john", "Source_ip": "88.99.11.22", "action": "built", "Source_Country": "Russia", "source_state": "Moscow", "port": 443}
"""

@router.post("/inject")
async def inject_scenario(payload: Dict[str, str], db: Session = Depends(get_db)):
    scenario_id = payload.get("scenario")
    if scenario_id == "A":
        # Awaiting because ingest_file is sync, but the websocket broadcast is inside it if we pass db?
        # Wait, ingest_file broadcasts asynchronously but it's not declared async. 
        # Actually in api/events.py it was done manually in the route, but in scenarios we should just call ingest_file and broadcast.
        pass
    
    content = SCENARIO_A if scenario_id == "A" else SCENARIO_B
    source_type = "json" if scenario_id == "A" else "json"  # NDJSON will be handled by GenericJSONParser
    
    # We do a direct ingest
    result = ingest_file(content, filename=f"scenario_{scenario_id}.json", source_type=source_type, db=db)
    
    # Broadcast via WebSocket
    from backend.realtime.websocket import manager
    for evt in result.get("events", []):
        # ensure dict mapping for WS
        evt_dict = {
            "id": evt.get("id", ""),
            "timestamp": evt.get("timestamp", ""),
            "event_type": evt.get("event_type", ""),
            "source": evt.get("source", ""),
            "source_ip": evt.get("source_ip", ""),
            "hostname": evt.get("hostname", ""),
            "username": evt.get("username", ""),
            "process": evt.get("process", ""),
            "command_line": evt.get("command_line", ""),
            "raw_event": evt.get("raw_event_id", "")
        }
        await manager.broadcast({"type": "new_event", "data": evt_dict})
    for alert in result.get("alerts", []):
        await manager.broadcast({"type": "new_alert", "data": alert})
        
    return {"message": f"Scenario {scenario_id} injected.", "stats": result.get("stats")}
