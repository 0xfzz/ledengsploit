import time
import json
from collections import deque
from typing import Any, Callable, List, Optional
from core.config import Config
from core.models.packet import DataPacket
from core.models.schema import WorkflowSchema, PipelineSchema
from core.models.metadata import RunMetadata
from core.storage import ResultStorage
from core.logger import ExecutionLogger
from .navigator import GraphNavigator
from .state import ReactiveState
import os
from .runner import NodeTaskRunner
from core.storage import INPUTS_DIR
from .monitor import monitor

class PipelineOrchestrator:
    """Main orchestrator for Workflow and Pipeline level execution."""
    
    def __init__(self, workflow: WorkflowSchema, config: Config, 
                 storage_factory: Callable[[str, str], ResultStorage]):
        self.workflow = workflow
        self.config = config
        self.storage_factory = storage_factory

    def _init_storage(self, workflow_id: str, run_id: str, pipeline_id: str, existing: Optional[ResultStorage]) -> ResultStorage:
        if existing: return existing
        storage = self.storage_factory(workflow_id, run_id)
        storage.write_metadata(RunMetadata(
            run_id=run_id, workflow_id=workflow_id, pipeline_id=pipeline_id, start_time=time.time()
        ))
        return storage

    async def execute_workflow(self, run_id: str, initial_packets: List[DataPacket]) -> List[DataPacket]:
        storage = self._init_storage(self.workflow.id, run_id, "entry", None)
        workflow_logger = ExecutionLogger(storage, run_id=run_id)
        workflow_logger.info(f"Starting Workflow Execution: {self.workflow.name} (Run: {run_id})")

        # 1. Direct Source Loading: Auto-fill initial packets from raw_input_source if empty
        if not initial_packets and self.workflow.raw_input_source:
            input_file_path = os.path.join(INPUTS_DIR, self.workflow.raw_input_source)
            if not os.path.exists(input_file_path):
                raise FileNotFoundError(f"Required input source file not found: {input_file_path}")
                
            workflow_logger.info(f"Orchestrator sourcing initial data from: {self.workflow.raw_input_source}")
            with open(input_file_path, "r") as file_handle:
                content = file_handle.read().strip()
            
            if not content:
                raise ValueError(f"Required input source file is empty: {input_file_path}")

            initial_packets = [
                DataPacket(types=[]).add_data("raw_input", content)
            ]
        
        # Reset monitor for new run
        monitor.reset()
        
        # 2. Build Navigation & State
        pipelines = self.workflow.pipelines
        edges = self.workflow.edges
        phase_map = GraphNavigator.compute_phase_map(pipelines, edges)
        state = ReactiveState(pipelines, edges)
        
        entry_pipes = GraphNavigator.find_entry_points(pipelines, edges)
        terminal_pipes = set(GraphNavigator.find_terminal_points(pipelines, edges))
        
        # Validate Pre-processors (Only one pre-processor entry point allowed)
        pre_processor_ids = self.workflow.get_pipeline_ids_by_type("pre_processor_pipeline") & set(entry_pipes)
        if len(pre_processor_ids) > 1:
            workflow_logger.error(f"Multiple pre-processor pipelines found in workflow {self.workflow.id}")
            return []

        # Orchestrate Reactive Loop
        queue = deque((pipeline_id, initial_packets) for pipeline_id in entry_pipes)
        final_results = []

        while queue:
            pipeline_id, packets = queue.popleft()
            pipe = state.entities_map.get(pipeline_id)
            if not pipe: continue

            is_terminal = pipeline_id in terminal_pipes
            results = await self.execute_pipeline(
                pipeline_id, run_id, packets, storage,
                is_final=is_terminal, 
                phase_number=phase_map.get(pipeline_id, 1),
                flush=False
            )

            if is_terminal: final_results.extend(results)

            # Route to next pipelines
            for source, destination in edges:
                if source != pipeline_id: continue
                
                # Check for "JOIN" requirements at pipeline entries
                destination_pipeline = state.entities_map.get(destination)
                force_join = self._pipeline_needs_join(destination_pipeline)
                
                if state.is_ready(destination, results, force_join=force_join):
                    queue.append((destination, state.get_and_clear_inputs(destination)))

        storage.flush()
        storage.update_metadata(status="completed", end_time=time.time())
        workflow_logger.success(f"Workflow {self.workflow.id} execution complete.")
        return final_results

    def _pipeline_needs_join(self, pipe: Optional[PipelineSchema]) -> bool:
        if not pipe: return False
        entry_nodes = GraphNavigator.find_entry_points(pipe.nodes, pipe.edges)
        nodes_map = {node.id: node for node in pipe.nodes}
        for node_id in entry_nodes:
            node = nodes_map.get(node_id)
            tool = self.config.get_tool(node.tool) if node else None
            if tool and tool.input_mode == "merge_inputs":
                return True
        return False

    async def execute_pipeline(self, pipeline_id: str, run_id: str, initial_packets: List[DataPacket], 
                               storage: Optional[ResultStorage] = None, is_final: bool = False, 
                               phase_number: int = 1, flush: bool = True) -> List[DataPacket]:
        pipe = next((pipeline for pipeline in self.workflow.pipelines if pipeline.id == pipeline_id), None)
        storage = self._init_storage(self.workflow.id, run_id, pipeline_id, storage)
        pipe_logger = ExecutionLogger(storage, run_id=run_id, pipeline_id=pipeline_id)

        if not pipe or not pipe.nodes:
            pipe_logger.info(f"Pipeline {pipeline_id} is empty (passthrough). Passing {len(initial_packets)} packets.")
            return initial_packets

        pipe_logger.info(f"Starting Pipeline: {pipe.name} ({run_id})")
        
        state = ReactiveState(pipe.nodes, pipe.edges)
        entry_nodes = GraphNavigator.find_entry_points(pipe.nodes, pipe.edges)
        term_nodes = set(GraphNavigator.find_terminal_points(pipe.nodes, pipe.edges))
        
        queue = deque((node_id, initial_packets) for node_id in entry_nodes)
        results_collector = initial_packets if not entry_nodes else []

        while queue:
            node_id, packets = queue.popleft()
            node = state.entities_map.get(node_id)
            
            if node.tool:
                # Build Node Storage ID: e.g. "1-phase-pipe1-tool" or "999-final-pipe1-tool"
                prefix = "999" if is_final else str(phase_number)
                step = "final" if is_final else "phase"
                storage_id = f"{prefix}-{step}-{pipeline_id}-{node.tool.split('.')[-1]}"
                
                results = await NodeTaskRunner.run_node(node, run_id, packets, storage_id, storage, self.config, pipeline_id, workflow_id=self.workflow.id)
            else:
                results = packets

            if node_id in term_nodes:
                results_collector.extend(results)

            # Route to next nodes
            for source, destination in pipe.edges:
                if source == node_id:
                    destination_node = state.entities_map.get(destination)
                    tool = self.config.get_tool(destination_node.tool) if destination_node else None
                    force_join = tool and tool.input_mode == "merge_inputs"
                    
                    if state.is_ready(destination, results, force_join=force_join):
                        queue.append((destination, state.get_and_clear_inputs(destination)))

        if flush:
            storage.flush()
            # Save final monitor snapshot to disk for historical accuracy
            stats_file = os.path.join(storage.base_path, "stats.json")
            with open(stats_file, "w") as file_handle:
                json.dump(monitor.get_snapshot(), file_handle)
            storage.update_metadata(status="completed", end_time=time.time())
            pipe_logger.success(f"Pipeline {pipe.name} execution complete.")
        
        return results_collector
