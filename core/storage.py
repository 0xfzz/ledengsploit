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

    def __init__(self, workflow_id: str, run_id: str):
        self.workflow_id = workflow_id
        self.run_id = run_id
        self.base_path = os.path.join(RESULTS_DIR, workflow_id, run_id)
        self.data_path = os.path.join(self.base_path, "nodes")
        os.makedirs(self.data_path, exist_ok=True)
        
        # In-memory buffer for results (node_id -> list of DataPackets)
        self.buffer: Dict[str, List[DataPacket]] = {}
        self.log_file = os.path.join(self.base_path, "logs.jsonl")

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
                    "workflow_id": self.workflow_id,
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

    def append_log(self, entry: Dict[str, Any]):
        """Append a structured log entry to the run's log file."""
        with self._lock:
            with open(self.log_file, "a") as f:
                f.write(json.dumps(entry) + "\n")

    def get_logs(self) -> List[Dict[str, Any]]:
        """Read all logs from the run's log file."""
        if not os.path.exists(self.log_file):
            return []
        logs = []
        with open(self.log_file, "r") as f:
            for line in f:
                if line.strip():
                    logs.append(json.loads(line))
        return logs

    async def follow_logs(self, interval: float = 0.5):
        """Async generator that yields lines from the log file as they are appended (tail -f style)."""
        import asyncio
        if not os.path.exists(self.log_file):
            # Wait for file to be created
            while not os.path.exists(self.log_file):
                await asyncio.sleep(interval)

        with open(self.log_file, "r") as f:
            while True:
                line = f.readline()
                if not line:
                    # Check if the run is still active (metatada)
                    meta_file = os.path.join(self.base_path, "run_metadata.json")
                    if os.path.exists(meta_file):
                        with open(meta_file, "r") as mf:
                            meta = json.load(mf)
                            # If run is completed, stop following since no more logs will come
                            if meta.get("status") == "completed":
                                # One last check for remaining lines
                                last_lines = f.readlines()
                                for l in last_lines:
                                    if l.strip(): yield json.loads(l)
                                break
                    
                    await asyncio.sleep(interval)
                    continue
                
                if line.strip():
                    yield json.loads(line)

