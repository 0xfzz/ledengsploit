import asyncio
import re
import time
from collections import deque
from typing import Any, Callable, Dict, List, Optional
from core.config import Config
from core.models import WorkspaceSchema, PipelineSchema, DataPacket, RunMetadata
from core.storage import ResultStorage

class PipelineEngine:
    def __init__(self, workspace: WorkspaceSchema, config: Config, result_storage_factory: Callable[[str, str], ResultStorage]):
        self.workspace = workspace
        self.config = config
        self.result_storage_factory = result_storage_factory

    def _get_pipeline_by_id(self, pipeline_id: str) -> Optional[PipelineSchema]:
        for pipe in self.workspace.pipelines:
            if pipe.id == pipeline_id:
                return pipe
        return None

    def _init_storage(self, pipeline_id: str, run_id: str, res_storage: Optional[ResultStorage]) -> ResultStorage:
        if res_storage is not None:
            return res_storage

        new_storage = self.result_storage_factory(self.workspace.id, run_id)
        new_storage.write_metadata(RunMetadata(
            run_id=run_id,
            workspace_id=self.workspace.id,
            pipeline_id=pipeline_id,
            start_time=time.time()
        ))
        return new_storage

    def _build_nodes_map(self, pipeline: PipelineSchema) -> Dict[str, Any]:
        return {node.id: node for node in pipeline.nodes}

    def _find_entry_nodes(self, pipeline: PipelineSchema) -> List[str]:
        entry_nodes = {node.id for node in pipeline.nodes}
        for _, dst_id in pipeline.edges:
            entry_nodes.discard(dst_id)
        return list(entry_nodes)

    def _find_terminal_nodes(self, pipeline: PipelineSchema) -> List[str]:
        terminal_nodes = {node.id for node in pipeline.nodes}
        for src_id, _ in pipeline.edges:
            terminal_nodes.discard(src_id)
        return list(terminal_nodes)

    def _storage_node_id(self, pipeline_id: str, node_tool: str, parent_node_id: str, is_final_branch: bool) -> str:
        phase_num_match = re.search(r"\d+", parent_node_id)
        phase_num = phase_num_match.group() if phase_num_match else "0"
        step = "final" if is_final_branch else "phase"
        tool_name = node_tool.split(".")[-1]
        return f"{phase_num}-{step}-{pipeline_id}-{tool_name}"

    async def _run_tool_node(self, node, run_id: str, packets: List[DataPacket], storage_node_id: str, res_storage: ResultStorage) -> List[DataPacket]:
        print(f"  [>] Processing tool {storage_node_id} with {len(packets)} packets")

        tool = self.config.get_tool(node.tool)
        if not tool:
            print(f"    [!] Tool {node.tool} not found.")
            return []

        if tool.can_parallel:
            results = tool.execute(run_id, packets)
        else:
            loop_tasks = [
                asyncio.to_thread(tool.execute, f"{run_id}:{storage_node_id}:{i}", p)
                for i, p in enumerate(packets)
            ]
            batch_results = await asyncio.gather(*loop_tasks)
            results = [item for batch in batch_results for item in batch]

        res_storage.append_results(storage_node_id, results)
        return results

    async def execute_run(self, pipeline_id: str, run_id: str, initial_packets: List[DataPacket], res_storage: Optional[ResultStorage] = None, parent_node_id: str = "", is_final_branch: bool = False) -> List[DataPacket]:
        pipeline = self._get_pipeline_by_id(pipeline_id)
        if not pipeline:
            print(f"[!] Pipeline {pipeline_id} not found.")
            return []

        print(f"[*] Starting Fan-out Engine for: {pipeline.name} ({run_id})")
        
        res_storage = self._init_storage(pipeline_id, run_id, res_storage)

        nodes_map = self._build_nodes_map(pipeline)
        entry_nodes = self._find_entry_nodes(pipeline)
        terminal_nodes = set(self._find_terminal_nodes(pipeline))

        task_queue = deque((node_id, initial_packets) for node_id in entry_nodes)
        final_pipeline_results: List[DataPacket] = []

        while task_queue:
            node_id, packets = task_queue.popleft()
            node = nodes_map.get(node_id)
            if not node:
                continue

            results: List[DataPacket] = []
            if node.tool:
                storage_node_id = self._storage_node_id(pipeline_id, node.tool, parent_node_id, is_final_branch)
                results = await self._run_tool_node(node, run_id, packets, storage_node_id, res_storage)

            elif node.pipeline_id:
                nested_is_final = is_final_branch or (parent_node_id == "" and node_id in terminal_nodes)
                results = await self.execute_run(
                    node.pipeline_id, 
                    run_id, 
                    packets, 
                    res_storage=res_storage, 
                    parent_node_id=node_id,
                    is_final_branch=nested_is_final
                )

            if node_id in terminal_nodes:
                final_pipeline_results.extend(results)

            for src_id, dst_id in pipeline.edges:
                if src_id == node_id:
                    task_queue.append((dst_id, results))

        if parent_node_id == "":
            res_storage.flush()
            print(f"[*] Run {run_id} finished.")
        
        return final_pipeline_results
