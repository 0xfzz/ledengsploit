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
FILES_DIR = os.path.join(RESULTS_DIR, "files")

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
                workflow = self.get_by_id(workflow_id)
                if workflow:
                    workflows.append(workflow)
            except Exception as e:
                print(f"[!] Error loading workflow from {backend_path}: {e}")
        return workflows

    def get_by_id(self, workflow_id: str) -> Optional[WorkflowFrontendSchema]:
        """Combines backend logic and frontend layout into a unified schema."""
        backend_path = self._get_backend_path(workflow_id)
        frontend_path = self._get_frontend_path(workflow_id)
        
        if not os.path.exists(backend_path):
            return None

        try:
            # 1. Load Backend Data (Logic Master)
            with open(backend_path, "r") as file_handle:
                backend_data = json.load(file_handle)
            
            # Legacy Check: If the JSON contains an 'inputs' field, it's the old format
            if "inputs" in backend_data:
                raise ValueError(f"Workflow '{workflow_id}' uses a legacy format and cannot be loaded.")

            # 2. Load Frontend Data (Layout Master) - Strict requirement
            if not os.path.exists(frontend_path):
                raise FileNotFoundError(f"Frontend layout file missing for workflow '{workflow_id}'")
            
            with open(frontend_path, "r") as file_handle:
                frontend_data = json.load(file_handle)

            # 3. Smart Merge: Use Frontend as the structure, but Backend as the logic for stages
            backend_pipes_map = {pipeline['id']: pipeline for pipeline in backend_data.get('pipelines', [])}
            
            # We iterate the frontend pipelines (master list for UI)
            final_pipelines = []
            for pipeline_ui in frontend_data.get('pipelines', []):
                if pipeline_ui.get('type') == 'input_source':
                    # Input nodes are UI-only and fully contained in frontend JSON
                    final_pipelines.append(pipeline_ui)
                else:
                    # Stage nodes: Merge UI layout with Backend logic
                    pipeline_logic = backend_pipes_map.get(pipeline_ui['id'])
                    if pipeline_logic:
                        # Combine: Layout from UI, Logic from Backend
                        merged_pipeline = {**pipeline_logic, **pipeline_ui}
                        # Ensure nodes also get their layout if available in UI
                        ui_nodes_map = {node['id']: node for node in pipeline_ui.get('nodes', [])}
                        for node_logic in merged_pipeline.get('nodes', []):
                            node_ui = ui_nodes_map.get(node_logic['id'])
                            if node_ui:
                                node_logic['x'] = node_ui.get('x', 0)
                                node_logic['y'] = node_ui.get('y', 0)
                        final_pipelines.append(merged_pipeline)
                    else:
                        # If for some reason it's missing in backend, keep UI version
                        final_pipelines.append(pipeline_ui)

            # 4. Final Assembly
            merged = {
                **backend_data,  # Contains workflow id, name, raw_input_source, etc.
                **frontend_data, # Contains frontend-specific fields + edges (including input edges)
                "pipelines": final_pipelines
            }
            
            # Lazy Loading Optimization: Remove bulk content from the main JSON
            for pipeline in merged["pipelines"]:
                if pipeline.get("type") == "input_source":
                    pipeline.pop("input_value", None)
                    pipeline.pop("file_name", None)

            return WorkflowFrontendSchema(**merged)
        except Exception as error:
            print(f"[!] Error reading workflow {workflow_id}: {error}")
            import traceback
            traceback.print_exc()
            raise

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
                    with open(input_path, "w") as file_handle:
                        file_handle.write(input_content)
                raw_input_file = input_file
            else:
                # Execution stage — strip UI-only layout fields (deeply)
                pipeline_logic = pipe.model_dump(exclude={"x": True, "y": True, "nodes": {"__all__": {"x": True, "y": True}}})
                backend_pipelines.append(pipeline_logic)
                pipeline_ids.add(pipe.id)
        
        # Determine timestamps
        backend_path = self._get_backend_path(workflow.id)
        frontend_path = self._get_frontend_path(workflow.id)
        existing_created_at = None
        if os.path.exists(backend_path):
            try:
                with open(backend_path, "r") as file_handle:
                    old_data = json.load(file_handle)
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
        with open(backend_path, "w") as file_handle:
            json.dump(backend_data, file_handle, indent=2)

        # 3. Save Frontend (Layout only — content never stored in JSON)
        frontend_data = workflow.model_dump()
        # Strip execution-logic fields from stage pipelines (already in backend.json)
        for pipeline in frontend_data["pipelines"]:
            if pipeline["type"] != "input_source":
                pipeline.pop("input_types", None)
                pipeline.pop("output_types", None)
        
        with open(frontend_path, "w") as file_handle:
            json.dump(frontend_data, file_handle, indent=2)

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
        metadata_file = os.path.join(self.base_path, "run_metadata.json")
        with open(metadata_file, "w") as file_handle:
            json.dump(metadata.model_dump(), file_handle, indent=2)

    def update_metadata(self, status: str, end_time: Optional[float] = None):
        metadata_file = os.path.join(self.base_path, "run_metadata.json")
        with self._lock:
            if os.path.exists(metadata_file):
                with open(metadata_file, "r") as file_handle:
                    data = json.load(file_handle)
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

            with open(metadata_file, "w") as file_handle:
                json.dump(data, file_handle, indent=2)

    def append_results(self, node_id: str, results: List[DataPacket]):
        if node_id not in self.buffer:
            self.buffer[node_id] = []
        self.buffer[node_id].extend(results)

    def flush(self):
        """Persist all buffered results to disk (JSONL)."""
        with self._lock:
            for node_id, packets in self.buffer.items():
                node_file = os.path.join(self.data_path, f"{node_id}.jsonl")
                with open(node_file, "a") as file_handle:
                    for packet in packets:
                        file_handle.write(json.dumps(packet.model_dump()) + "\n")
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
        with open(node_file, "r") as file_handle:
            for line in file_handle:
                if line.strip():
                    packets.append(DataPacket(**json.loads(line)))
        return packets

    def get_run_stats(self) -> Dict[str, Any]:
        """Reconstruct orchestration stats from saved results on disk."""
        # Priority 1: Check stats.json (accurate persistent snapshot if run finished)
        stats_file = os.path.join(self.base_path, "stats.json")
        if os.path.exists(stats_file):
            try:
                with open(stats_file, "r") as file_handle:
                    return json.load(file_handle)
            except Exception:
                pass

        return {
            "processed_packets": {},
            "active_tasks": {},
            "global_queue_depth": 0
        }

    def get_metadata(self) -> Dict[str, Any]:
        """Safely reads run metadata from disk."""
        metadata_file = os.path.join(self.base_path, "run_metadata.json")
        if not os.path.exists(metadata_file):
            return {}
        try:
            with open(metadata_file, "r") as file_handle:
                return json.load(file_handle)
        except Exception:
            return {}

    def get_completed_node_ids(self) -> List[str]:
        """Scans the nodes directory for completed result files."""
        if not os.path.exists(self.data_path):
            return []
        return [
            filename.replace(".jsonl", "") 
            for filename in os.listdir(self.data_path) 
            if filename.endswith(".jsonl")
        ]

    def get_status_summary(self, monitor_snapshot: Dict[str, Any]) -> Dict[str, Any]:
        """Aggregates status, node statuses, and orchestration stats into a single summary."""
        metadata = self.get_metadata()
        status = metadata.get("status", "unknown")
        completed_nodes = self.get_completed_node_ids()
        
        # Use live monitor stats if running, otherwise fallback to persistent stats
        if status in ["running", "pending", "started"]:
            stats = monitor_snapshot
        else:
            stats = self.get_run_stats()

        return {
            "run_id": self.run_id,
            "status": status,
            "node_status": {node: "success" for node in completed_nodes},
            "orchestration_stats": stats
        }

    def append_log(self, entry: Dict[str, Any]):
        """Append a structured log entry to the run's log file."""
        with self._lock:
            with open(self.log_file, "a") as file_handle:
                file_handle.write(json.dumps(entry) + "\n")

    def get_logs(self) -> List[Dict[str, Any]]:
        """Read all logs from the run's log file."""
        if not os.path.exists(self.log_file):
            return []
        logs = []
        with open(self.log_file, "r") as file_handle:
            for line in file_handle:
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

        with open(self.log_file, "r") as file_handle:
            while True:
                line = file_handle.readline()
                if not line:
                    # Check if the run is still active (metatada)
                    metadata_file = os.path.join(self.base_path, "run_metadata.json")
                    if os.path.exists(metadata_file):
                        with open(metadata_file, "r") as metadata_file_handle:
                            metadata = json.load(metadata_file_handle)
                            # If run is completed, stop following since no more logs will come
                            if metadata.get("status") == "completed":
                                # One last check for remaining lines
                                last_lines = file_handle.readlines()
                                for log_line in last_lines:
                                    if log_line.strip(): yield json.loads(log_line)
                                break
                    
                    await asyncio.sleep(interval)
                    continue
                
                if line.strip():
                    yield json.loads(line)

