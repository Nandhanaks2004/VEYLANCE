import asyncio
import subprocess
import json
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime
from backend.core.database import SessionLocal
from backend.pipeline.parser import parse_and_normalize_event
from backend.services.detection import run_detection_engine
from backend.services.ioc_extractor import extract_and_enrich_iocs
from backend.schemas.events import NormalizedEventSchema
from backend.schemas.cases import AlertSchema
from backend.realtime.websocket import manager

class WindowsMonitor:
    def __init__(self):
        self.running = False
        self.task = None
        self.seen_events = set()

    async def start(self):
        if self.running:
            return
        self.running = True
        self.task = asyncio.create_task(self._poll_loop())

    async def stop(self):
        self.running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
            self.task = None

    async def _poll_loop(self):
        # Pre-seed seen events to avoid flooding on start
        self._fetch_latest("Security")
        self._fetch_latest("Microsoft-Windows-Sysmon/Operational")
        
        while self.running:
            await asyncio.sleep(5)
            try:
                events = []
                events.extend(self._fetch_latest("Security", count=10))
                events.extend(self._fetch_latest("Microsoft-Windows-Sysmon/Operational", count=10))
                
                new_events = []
                for ev in events:
                    ev_id_record = f"{ev.get('RecordId', '')}-{ev.get('Channel', '')}"
                    if ev_id_record not in self.seen_events and ev.get('RecordId'):
                        self.seen_events.add(ev_id_record)
                        
                        # Only track specific IDs
                        event_id = str(ev.get('Id', '0'))
                        if ev.get('Channel') == "Security" and event_id not in ["4625", "4624", "4672"]:
                            continue
                        if "Sysmon" in ev.get('Channel') and event_id not in ["1", "3", "11"]:
                            continue
                            
                        # Normalize a bit for CEM
                        raw_data = {
                            "source": "windows_monitor",
                            "EventID": event_id,
                            "TimeCreated": ev.get("TimeCreated", ""),
                            "Computer": ev.get("MachineName", ""),
                        }
                        
                        # Add properties
                        props = ev.get("Properties", [])
                        if props:
                            if event_id == "4624" or event_id == "4625":
                                # target username usually prop 5
                                if len(props) > 5:
                                    raw_data["TargetUserName"] = props[5].get("Value")
                                if len(props) > 18:
                                    raw_data["IpAddress"] = props[18].get("Value")
                            elif event_id == "1": # Sysmon process creation
                                if len(props) > 4:
                                    raw_data["Image"] = props[4].get("Value")
                                if len(props) > 10:
                                    raw_data["CommandLine"] = props[10].get("Value")
                        new_events.append(raw_data)
                
                if new_events:
                    db = SessionLocal()
                    try:
                        for raw_ev in new_events:
                            norm = parse_and_normalize_event(raw_ev, source="windows_live", db=db)
                            alert = run_detection_engine(event=norm, db=db)
                            extract_and_enrich_iocs(event=norm, db=db)
                            db.flush()
                            db.refresh(norm)
                            
                            # Broadcast Event
                            evt_dict = {
                                "id": norm.id,
                                "timestamp": norm.timestamp.isoformat() if norm.timestamp else "",
                                "event_type": norm.event_type or "system_event",
                                "source": norm.source or "sysmon",
                                "source_ip": norm.source_ip or "-",
                                "hostname": norm.hostname or "-",
                                "username": norm.username or "-",
                                "process": norm.process or "-",
                                "command_line": norm.command_line or norm.process or "-",
                                "raw_event": norm.raw_event_id or ""
                            }
                            await manager.broadcast({"type": "new_event", "data": evt_dict})
                            
                            if alert:
                                db.refresh(alert)
                                alert_dict = AlertSchema.model_validate(alert).model_dump(mode="json")
                                await manager.broadcast({"type": "new_alert", "data": alert_dict})
                        db.commit()
                    finally:
                        db.close()
            except Exception as e:
                print(f"Windows Monitor error: {e}")

    def _fetch_latest(self, log_name, count=5):
        try:
            # Requires PowerShell 5+
            script = f'Get-WinEvent -LogName "{log_name}" -MaxEvents {count} -ErrorAction SilentlyContinue | ConvertTo-Json -Depth 2'
            result = subprocess.run(["powershell", "-Command", script], capture_output=True, text=True, creationflags=subprocess.CREATE_NO_WINDOW)
            if result.returncode != 0 or not result.stdout.strip():
                return []
            data = json.loads(result.stdout)
            if isinstance(data, dict):
                return [data]
            return data
        except Exception:
            return []

monitor_service = WindowsMonitor()
