import time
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
from .runner import NodeTaskRunner

class PipelineOrchestrator:
    """Main orchestrator for Workflow and Pipeline level execution."""
    
    def __init__(self, workflow: WorkflowSchema, config: Config, 
                 storage_factory: Callable[[str, str], ResultStorage]):
        self.workflow = workflow
        self.config = config
        self.storage_factory = storage_factory

    def _init_storage(self, workflow_id: str, run_id: str, pipe_id: str, existing: Optional[ResultStorage]) -> ResultStorage:
        if existing: return existing
        storage = self.storage_factory(workflow_id, run_id)
        storage.write_metadata(RunMetadata(
            run_id=run_id, workflow_id=workflow_id, pipeline_id=pipe_id, start_time=time.time()
        ))
        return storage

    async def execute_workflow(self, run_id: str, initial_packets: List[DataPacket]) -> List[DataPacket]:
        storage = self._init_storage(self.workflow.id, run_id, "entry", None)
        wf_logger = ExecutionLogger(storage, run_id=run_id)
        wf_logger.info(f"Starting Workflow Execution: {self.workflow.name} (Run: {run_id})")
        
        # Build Navigation & State
        pipelines = self.workflow.pipelines
        edges = self.workflow.edges
        phase_map = GraphNavigator.compute_phase_map(pipelines, edges)
        state = ReactiveState(pipelines, edges)
        
        entry_pipes = GraphNavigator.find_entry_points(pipelines, edges)
        terminal_pipes = set(GraphNavigator.find_terminal_points(pipelines, edges))
        
        # Validate Pre-processors
        pre_pipes = [p.id for p in pipelines if p.type == "pre_processor_pipeline" and p.id in entry_pipes]
        if len(pre_pipes) > 1:
            wf_logger.error(f"Multiple pre-processor pipelines found in workflow {self.workflow.id}")
            return []

        # Orchestrate Reactive Loop
        queue = deque((pid, initial_packets) for pid in entry_pipes)
        final_results = []

        while queue:
            pid, packets = queue.popleft()
            pipe = state.entities_map.get(pid)
            if not pipe: continue

            is_term = pid in terminal_pipes
            results = await self.execute_pipeline(
                pid, run_id, packets, storage,
                is_final=is_term, 
                phase_num=phase_map.get(pid, 1),
                flush=False
            )

            if is_term: final_results.extend(results)

            # Route to next pipelines
            for src, dst in edges:
                if src != pid: continue
                
                # Check for "JOIN" requirements at pipeline entries
                dst_pipe = state.entities_map.get(dst)
                force_join = self._pipeline_needs_join(dst_pipe)
                
                if state.is_ready(dst, results, force_join=force_join):
                    queue.append((dst, state.get_and_clear_inputs(dst)))

        storage.flush()
        storage.update_metadata(status="completed", end_time=time.time())
        wf_logger.success(f"Workflow {self.workflow.id} execution complete.")
        return final_results

    def _pipeline_needs_join(self, pipe: Optional[PipelineSchema]) -> bool:
        if not pipe: return False
        entry_nodes = GraphNavigator.find_entry_points(pipe.nodes, pipe.edges)
        nodes_map = {n.id: n for n in pipe.nodes}
        for nid in entry_nodes:
            node = nodes_map.get(nid)
            tool = self.config.get_tool(node.tool) if node else None
            if tool and tool.input_mode == "merge_inputs":
                return True
        return False

    async def execute_pipeline(self, pipeline_id: str, run_id: str, initial_packets: List[DataPacket], 
                               storage: Optional[ResultStorage] = None, is_final: bool = False, 
                               phase_num: int = 1, flush: bool = True) -> List[DataPacket]:
        pipe = next((p for p in self.workflow.pipelines if p.id == pipeline_id), None)
        storage = self._init_storage(self.workflow.id, run_id, pipeline_id, storage)
        pipe_logger = ExecutionLogger(storage, run_id=run_id, pipeline_id=pipeline_id)

        if not pipe:
            pipe_logger.error(f"Pipeline {pipeline_id} not found.")
            return []

        pipe_logger.info(f"Starting Pipeline: {pipe.name} ({run_id})")
        
        state = ReactiveState(pipe.nodes, pipe.edges)
        entry_nodes = GraphNavigator.find_entry_points(pipe.nodes, pipe.edges)
        term_nodes = set(GraphNavigator.find_terminal_points(pipe.nodes, pipe.edges))
        
        queue = deque((nid, initial_packets) for nid in entry_nodes)
        results_collector = []

        while queue:
            nid, packets = queue.popleft()
            node = state.entities_map.get(nid)
            
            if node.tool:
                # Build Node Storage ID: e.g. "1-phase-pipe1-tool" or "999-final-pipe1-tool"
                prefix = "999" if is_final else str(phase_num)
                step = "final" if is_final else "phase"
                storage_id = f"{prefix}-{step}-{pipeline_id}-{node.tool.split('.')[-1]}"
                
                results = await NodeTaskRunner.run_node(node, run_id, packets, storage_id, storage, self.config, pipeline_id)
            else:
                results = packets

            if nid in term_nodes:
                results_collector.extend(results)

            # Route to next nodes
            for src, dst in pipe.edges:
                if src == nid:
                    dst_node = state.entities_map.get(dst)
                    tool = self.config.get_tool(dst_node.tool) if dst_node else None
                    force_join = tool and tool.input_mode == "merge_inputs"
                    
                    if state.is_ready(dst, results, force_join=force_join):
                        queue.append((dst, state.get_and_clear_inputs(dst)))

        if flush:
            storage.flush()
            storage.update_metadata(status="completed", end_time=time.time())
            pipe_logger.success(f"Pipeline {pipe.name} execution complete.")
        
        return results_collector
