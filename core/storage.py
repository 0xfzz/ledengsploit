import json
import os
import time
import threading
from typing import List, Optional, Dict, Any
from core.models import WorkflowSchema, WorkflowFrontendSchema, DataPacket, RunMetadata
import glob

DATA_DIR = "data"
RESULTS_DIR = "results"
WORKFLOW_ROOT = os.path.join(DATA_DIR, "workflows")
BACKEND_DIR = os.path.join(WORKFLOW_ROOT, "backend")
FRONTEND_DIR = os.path.join(WORKFLOW_ROOT, "frontend")
INPUTS_DIR = os.path.join(DATA_DIR, "inputs")

class WorkflowStorage:
    def __init__(self, root_dir: str = WORKFLOW_ROOT):
        self.root_dir = root_dir
        self.backend_dir = BACKEND_DIR
        self.frontend_dir = FRONTEND_DIR
        self.inputs_dir = INPUTS_DIR
        os.makedirs(self.backend_dir, exist_ok=True)
        os.makedirs(self.frontend_dir, exist_ok=True)
        os.makedirs(self.inputs_dir, exist_ok=True)

    def _get_backend_path(self, workflow_id: str) -> str:
        return os.path.join(self.backend_dir, f"{workflow_id}.json")

    def _get_frontend_path(self, workflow_id: str) -> str:
        return os.path.join(self.frontend_dir, f"{workflow_id}.json")

    def _get_input_path(self, workflow_id: str) -> str:
        return os.path.join(self.inputs_dir, f"{workflow_id}.input.txt")

    def load_all(self) -> List[WorkflowFrontendSchema]:
        """Loads all workflows, merging backend logic with frontend layout if available."""
        workflows = []
        pattern = os.path.join(self.backend_dir, "*.json")
        for backend_path in glob.glob(pattern):
            try:
                workflow_id = os.path.basename(backend_path).replace(".json", "")
                wf = self.get_by_id(workflow_id)
                if wf:
                    workflows.append(wf)
            except Exception as e:
                print(f"[!] Error loading workflow from {backend_path}: {e}")
        return workflows

    def get_by_id(self, workflow_id: str) -> Optional[WorkflowFrontendSchema]:
        """Combines backend logic and frontend layout into a unified schema."""
        backend_path = self._get_backend_path(workflow_id)
        frontend_path = self._get_frontend_path(workflow_id)
        
        if not os.path.exists(backend_path):
            # Check legacy root path
            legacy_path = os.path.join(self.root_dir, f"workflow-{workflow_id}_workflow.json")
            if os.path.exists(legacy_path):
                # Auto-migrate on load
                with open(legacy_path, "r") as f:
                    legacy_data = json.load(f)
                os.rename(legacy_path, backend_path)
            else:
                return None

        try:
            # 1. Load Backend Data (Logic Master)
            with open(backend_path, "r") as f:
                backend_data = json.load(f)
            
            # 2. Load Frontend Data (Layout Master)
            frontend_data = {}
            if os.path.exists(frontend_path):
                with open(frontend_path, "r") as f:
                    frontend_data = json.load(f)
            else:
                # Fallback for legacy or partial saves
                frontend_data = backend_data.copy()

            # 3. Smart Merge: Use Frontend as the structure, but Backend as the logic for stages
            backend_pipes_map = {p['id']: p for p in backend_data.get('pipelines', [])}
            
            # We iterate the frontend pipelines (master list for UI)
            final_pipelines = []
            for p_ui in frontend_data.get('pipelines', []):
                if p_ui.get('type') == 'input_source':
                    # Input nodes are UI-only and fully contained in frontend JSON
                    final_pipelines.append(p_ui)
                else:
                    # Stage nodes: Merge UI layout with Backend logic
                    p_logic = backend_pipes_map.get(p_ui['id'])
                    if p_logic:
                        # Combine: Layout from UI, Logic from Backend
                        merged_p = {**p_logic, **p_ui}
                        # Ensure nodes also get their layout if available in UI
                        ui_nodes_map = {n['id']: n for n in p_ui.get('nodes', [])}
                        for n_logic in merged_p.get('nodes', []):
                            n_ui = ui_nodes_map.get(n_logic['id'])
                            if n_ui:
                                n_logic['x'] = n_ui.get('x', 0)
                                n_logic['y'] = n_ui.get('y', 0)
                        final_pipelines.append(merged_p)
                    else:
                        # If for some reason it's missing in backend, keep UI version
                        final_pipelines.append(p_ui)

            # 4. Final Assembly & Redundancy Cleanup
            merged = {
                **backend_data,  # Contains workflow id, name, raw_input_source, etc.
                **frontend_data, # Contains frontend-specific fields + edges (including input edges)
                "pipelines": final_pipelines
            }
            # Remove redundant inputs field if legacy exists
            merged.pop("inputs", None)
            
            # Lazy Loading Optimization: Remove bulk content from the main JSON
            for p in merged["pipelines"]:
                if p.get("type") == "input_source":
                    p.pop("input_value", None)
                    p.pop("file_name", None)

            return WorkflowFrontendSchema(**merged)
        except Exception as e:
            print(f"[!] Error reading workflow {workflow_id}: {e}")
            import traceback
            traceback.print_exc()
            return None

    def upsert(self, workflow: WorkflowFrontendSchema, input_content: str | None = None):
        """Splits the unified frontend schema into backend and frontend files."""
        # 1. Process pipelines — separate input_source nodes from execution stages
        backend_pipelines = []
        pipeline_ids = set()
        raw_input_file = None
        
        for pipe in workflow.pipelines:
            if pipe.type == "input_source":
                # Persist the raw input content if provided
                input_file = f"{workflow.id}.input.txt"
                input_path = self._get_input_path(workflow.id)
                if input_content is not None:
                    with open(input_path, "w") as f:
                        f.write(input_content)
                raw_input_file = input_file
            else:
                # Execution stage — strip UI-only layout fields (deeply)
                p_logic = pipe.model_dump(exclude={"x": True, "y": True, "nodes": {"__all__": {"x": True, "y": True}}})
                backend_pipelines.append(p_logic)
                pipeline_ids.add(pipe.id)
        
        # Determine timestamps
        backend_path = self._get_backend_path(workflow.id)
        frontend_path = self._get_frontend_path(workflow.id)
        existing_created_at = None
        if os.path.exists(backend_path):
            try:
                with open(backend_path, "r") as f:
                    old_data = json.load(f)
                    existing_created_at = old_data.get("created_at")
            except:
                pass
        
        if workflow.created_at is None:
            workflow.created_at = existing_created_at or time.time()
        
        workflow.updated_at = time.time()

        # 2. Build Backend JSON (pure execution logic, no UI metadata)
        workflow.raw_input_source = raw_input_file
        backend_data = {
            "id": workflow.id,
            "name": workflow.name,
            "description": workflow.description,
            "raw_input_source": raw_input_file,
            "created_at": workflow.created_at,
            "updated_at": workflow.updated_at,
            "pipelines": backend_pipelines,
            "edges": [
                edge for edge in workflow.edges 
                if edge[0] in pipeline_ids and edge[1] in pipeline_ids
            ]
        }

        # Save Backend
        backend_path = self._get_backend_path(workflow.id)
        with open(backend_path, "w") as f:
            json.dump(backend_data, f, indent=2)

        # 3. Save Frontend (Layout only — content never stored in JSON)
        frontend_data = workflow.model_dump()
        # Strip execution-logic fields from stage pipelines (already in backend.json)
        for p in frontend_data["pipelines"]:
            if p["type"] != "input_source":
                p.pop("input_types", None)
                p.pop("output_types", None)
        
        with open(frontend_path, "w") as f:
            json.dump(frontend_data, f, indent=2)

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

