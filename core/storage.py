import json
import os
import time
import threading
from typing import List, Optional, Dict, Any
from core.models import WorkflowSchema, DataPacket, RunMetadata
import glob

DATA_DIR = "data"
RESULTS_DIR = "results"
WORKFLOWS_DIR = os.path.join(DATA_DIR, "workflows")

class WorkflowStorage:
    def __init__(self, dir_path: str = WORKFLOWS_DIR):
        self.dir_path = dir_path
        os.makedirs(self.dir_path, exist_ok=True)

    def _get_file_path(self, workflow_id: str) -> str:
        return os.path.join(self.dir_path, f"workflow-{workflow_id}_workflow.json")

    def load_all(self) -> List[WorkflowSchema]:
        workflows = []
        pattern = os.path.join(self.dir_path, "workflow-*_workflow.json")
        for file_path in glob.glob(pattern):
            try:
                with open(file_path, "r") as f:
                    data = json.load(f)
                    workflows.append(WorkflowSchema(**data))
            except (json.JSONDecodeError, FileNotFoundError, Exception) as e:
                print(f"[!] Error loading workflow from {file_path}: {e}")
        return workflows

    def get_by_id(self, workflow_id: str) -> Optional[WorkflowSchema]:
        file_path = self._get_file_path(workflow_id)
        if not os.path.exists(file_path):
            return None
        try:
            with open(file_path, "r") as f:
                return WorkflowSchema(**json.load(f))
        except Exception:
            return None

    def upsert(self, workflow: WorkflowSchema):
        file_path = self._get_file_path(workflow.id)
        with open(file_path, "w") as f:
            json.dump(workflow.model_dump(), f, indent=2)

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

