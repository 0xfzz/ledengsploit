import json
import os
import time
import threading
from typing import List, Optional, Dict, Any
from core.models import WorkspaceSchema, DataPacket, RunMetadata

DATA_DIR = "data"
RESULTS_DIR = "results"
WORKSPACES_FILE = os.path.join(DATA_DIR, "workspaces.json")

class WorkspaceStorage:
    def __init__(self, file_path: str = WORKSPACES_FILE):
        self.file_path = file_path
        os.makedirs(DATA_DIR, exist_ok=True)
        if not os.path.exists(self.file_path):
            with open(self.file_path, "w") as f:
                json.dump([], f)

    def load_all(self) -> List[WorkspaceSchema]:
        try:
            with open(self.file_path, "r") as f:
                data = json.load(f)
                return [WorkspaceSchema(**ws) for ws in data]
        except (json.JSONDecodeError, FileNotFoundError):
            return []

    def get_by_id(self, workspace_id: str) -> Optional[WorkspaceSchema]:
        for ws in self.load_all():
            if ws.id == workspace_id:
                return ws
        return None

    def upsert(self, workspace: WorkspaceSchema):
        workspaces = self.load_all()
        for i, ws in enumerate(workspaces):
            if ws.id == workspace.id:
                workspaces[i] = workspace
                self._save(workspaces)
                return
        workspaces.append(workspace)
        self._save(workspaces)

    def _save(self, workspaces: List[WorkspaceSchema]):
        with open(self.file_path, "w") as f:
            json.dump([ws.model_dump() for ws in workspaces], f, indent=2)

class ResultStorage:
    _lock = threading.Lock() # Class-level lock for file safety

    def __init__(self, workspace_id: str, run_id: str):
        self.workspace_id = workspace_id
        self.run_id = run_id
        self.base_path = os.path.join(RESULTS_DIR, workspace_id, run_id)
        self.data_path = os.path.join(self.base_path, "nodes")
        os.makedirs(self.data_path, exist_ok=True)
        
        # In-memory buffer for results (node_id -> list of DataPackets)
        self.buffer: Dict[str, List[DataPacket]] = {}

    def write_metadata(self, metadata: RunMetadata):
        meta_file = os.path.join(self.base_path, "run_metadata.json")
        with open(meta_file, "w") as f:
            json.dump(metadata.model_dump(), f, indent=2)

    def update_metadata(self, status: str, end_time: Optional[float] = None):
        meta_file = os.path.join(self.base_path, "run_metadata.json")
        with self._lock:
            if os.path.exists(meta_file):
                with open(meta_file, "r") as f:
                    data = json.load(f)
            else:
                data = {
                    "run_id": self.run_id,
                    "workspace_id": self.workspace_id,
                    "pipeline_id": "",
                    "start_time": time.time(),
                    "config": {}
                }

            data["status"] = status
            if end_time is not None:
                data["end_time"] = end_time

            with open(meta_file, "w") as f:
                json.dump(data, f, indent=2)

    def append_results(self, node_id: str, results: List[DataPacket]):
        if node_id not in self.buffer:
            self.buffer[node_id] = []
        self.buffer[node_id].extend(results)

    def flush(self):
        """Persist all buffered results to disk (JSONL)."""
        with self._lock:
            for node_id, packets in self.buffer.items():
                node_file = os.path.join(self.data_path, f"{node_id}.jsonl")
                with open(node_file, "a") as f:
                    for packet in packets:
                        f.write(json.dumps(packet.model_dump()) + "\n")
        print(f"[*] Flushed results for run {self.run_id} to disk.")

    def get_results(self, node_id: str) -> List[DataPacket]:
        # Priority 1: Check memory buffer
        if node_id in self.buffer:
            return self.buffer[node_id]

        # Priority 2: Check disk
        node_file = os.path.join(self.data_path, f"{node_id}.jsonl")
        if not os.path.exists(node_file):
            return []
        
        packets = []
        with open(node_file, "r") as f:
            for line in f:
                if line.strip():
                    packets.append(DataPacket(**json.loads(line)))
        return packets

