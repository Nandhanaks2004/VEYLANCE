import json
from fastapi import WebSocket
from typing import List, Union

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        """Broadcast a message to all connected WebSocket clients.
        Accepts a JSON dict which will be auto-serialized.
        """
        message_str = json.dumps(message, default=str)
        for connection in self.active_connections:
            try:
                await connection.send_text(message_str)
            except Exception:
                pass

manager = ConnectionManager()
