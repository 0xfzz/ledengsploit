import asyncio
import re
import time
from collections import deque, defaultdict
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

    def _build_pipelines_map(self) -> Dict[str, PipelineSchema]:
        return {pipe.id: pipe for pipe in self.workspace.pipelines}

    def _find_workspace_entry_pipelines(self) -> List[str]:
        entry_pipelines = {pipe.id for pipe in self.workspace.pipelines}
        for _, dst_id in self.workspace.edges:
            entry_pipelines.discard(dst_id)
        return list(entry_pipelines)

    def _find_workspace_terminal_pipelines(self) -> List[str]:
        terminal_pipelines = {pipe.id for pipe in self.workspace.pipelines}
        for src_id, _ in self.workspace.edges:
            terminal_pipelines.discard(src_id)
        return list(terminal_pipelines)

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

    def _pipeline_requires_join(self, pipeline: PipelineSchema) -> bool:
        entry_nodes = self._find_entry_nodes(pipeline)
        nodes_map = self._build_nodes_map(pipeline)
        for node_id in entry_nodes:
            node = nodes_map.get(node_id)
            if not node:
                continue
            tool = self.config.get_tool(node.tool)
            if tool and tool.input_mode == "merge_inputs":
                return True
        return False

    def _storage_node_id(self, pipeline_id: str, node_tool: str, phase_num: int, is_final_branch: bool) -> str:
        step = "final" if is_final_branch else "phase"
        phase_str = "999" if is_final_branch else str(phase_num)
        tool_name = node_tool.split(".")[-1]
        return f"{phase_str}-{step}-{pipeline_id}-{tool_name}"

    def _compute_pipeline_phase_map(self) -> Dict[str, int]:
        pipelines = {pipe.id for pipe in self.workspace.pipelines}
        in_degree: Dict[str, int] = {pid: 0 for pid in pipelines}
        adjacency: Dict[str, List[str]] = {pid: [] for pid in pipelines}

        for src_id, dst_id in self.workspace.edges:
            if src_id in pipelines and dst_id in pipelines:
                adjacency[src_id].append(dst_id)
                in_degree[dst_id] += 1

        queue = deque([pid for pid, deg in in_degree.items() if deg == 0])
        phase_map: Dict[str, int] = {pid: 1 for pid in queue}

        while queue:
            current = queue.popleft()
            current_phase = phase_map.get(current, 1)
            for neighbor in adjacency.get(current, []):
                phase_map[neighbor] = max(phase_map.get(neighbor, 1), current_phase + 1)
                in_degree[neighbor] -= 1
                if in_degree[neighbor] == 0:
                    queue.append(neighbor)

        return phase_map

    def _expand_chunked_packets(self, packets: List[DataPacket]) -> List[DataPacket]:
        unpacked: List[DataPacket] = []
        for packet in packets:
            if not packet.is_chunked:
                unpacked.append(packet)
                continue

            for item_value in packet.value:
                unpacked.append(DataPacket(
                    id=packet.id,  # Link future children to this chunk explicitly
                    parent=packet.parent,
                    types=packet.types,
                    value=item_value,
                    attribute=packet.attribute.copy()
                ))
        return unpacked

    def _merge_chunked_packets(self, packets: List[DataPacket]) -> List[DataPacket]:
        if not packets:
            return []

        merged_values: List[Dict[str, Any]] = []
        merged_types: List[str] = []
        merged_attribute: Dict[str, Any] = {}
        parent_ids = set()

        for packet in packets:
            if packet.parent:
                parent_ids.add(packet.parent.id)

            if packet.is_chunked or isinstance(packet.value, list):
                merged_values.extend(packet.value)
            else:
                merged_values.append(packet.value)

            if not merged_types:
                merged_types = packet.types
            if not merged_attribute:
                merged_attribute = packet.attribute.copy()

        parent_ref = None
        if len(parent_ids) == 1:
            parent_ref = packets[0].parent
        elif parent_ids:
            merged_attribute = merged_attribute.copy()
            merged_attribute["merged_from"] = sorted(parent_ids)

        return [DataPacket(
            parent=parent_ref,
            types=merged_types,
            is_chunked=True,
            value=merged_values,
            attribute=merged_attribute
        )]

    async def _run_tool_node(self, node, run_id: str, packets: List[DataPacket], storage_node_id: str, res_storage: ResultStorage) -> List[DataPacket]:
        print(f"  [>] Processing tool {storage_node_id} with {len(packets)} packets")

        tool = self.config.get_tool(node.tool)
        if not tool:
            print(f"    [!] Tool {node.tool} not found.")
            return []

        # Unpack chunks to pass individual items to tools transparently
        input_mode = tool.input_mode
        if input_mode == "merge_inputs":
            merged_packets = self._merge_chunked_packets(packets)
            results = tool.execute(run_id, merged_packets) if merged_packets else []
        else:
            if input_mode == "chunked":
                unpacked_packets = packets
            else:
                unpacked_packets = self._expand_chunked_packets(packets)

            loop_tasks = [
                asyncio.to_thread(tool.execute, f"{run_id}:{storage_node_id}:{i}", [p])
                for i, p in enumerate(unpacked_packets)
            ]
            batch_results = await asyncio.gather(*loop_tasks)
            results = [item for batch in batch_results for item in batch]

        # Group and automatically compress results back into chunks if they exceed threshold
        grouped_results = defaultdict(list)
        for r in results:
            parent_id = r.parent.id if r.parent else "root"
            grouped_results[parent_id].append(r)

        post_processed_results = []
        for parent_id, group in grouped_results.items():
            if len(group) >= self.config.min_count_to_be_chunked:
                first = group[0]
                for i in range(0, len(group), self.config.chunk_size):
                    chunk_slice = group[i:i + self.config.chunk_size]
                    chunk_packet = DataPacket(
                        parent=first.parent,
                        types=first.types,
                        is_chunked=True,
                        value=[item.value for item in chunk_slice],
                        attribute=first.attribute.copy()
                    )
                    post_processed_results.append(chunk_packet)
            else:
                post_processed_results.extend(group)

        res_storage.append_results(storage_node_id, post_processed_results)
        return post_processed_results

    async def execute_workspace(self, run_id: str, initial_packets: List[DataPacket]) -> List[DataPacket]:
        if not self.workspace.pipelines:
            print(f"[!] Workspace {self.workspace.id} has no pipelines.")
            return []

        pipelines_map = self._build_pipelines_map()
        entry_pipelines = self._find_workspace_entry_pipelines()
        terminal_pipelines = set(self._find_workspace_terminal_pipelines())
        phase_map = self._compute_pipeline_phase_map()

        if not entry_pipelines:
            print(f"[!] Workspace {self.workspace.id} has no entry pipelines.")
            return []

        pre_pipelines = [
            pipeline_id for pipeline_id in entry_pipelines
            if pipelines_map.get(pipeline_id) and pipelines_map[pipeline_id].type == "pre_processor_pipeline"
        ]
        if len(pre_pipelines) > 1:
            print(f"  [!] Error: Workspace {self.workspace.id} has {len(pre_pipelines)} pre-processor pipelines. Only 1 is allowed!")
            return []

        for terminal_id in terminal_pipelines:
            t_pipe = pipelines_map.get(terminal_id)
            if t_pipe and t_pipe.type == "pipeline" and len(pipelines_map) > 1:
                print(f"  [!] Warning: Terminal pipeline {terminal_id} is not a post_processor_pipeline. Did you forget to add a post processor?")

        in_degree: Dict[str, int] = {pid: 0 for pid in pipelines_map.keys()}
        for src_id, dst_id in self.workspace.edges:
            if dst_id in in_degree:
                in_degree[dst_id] += 1

        join_required = {
            pid: self._pipeline_requires_join(pipe)
            for pid, pipe in pipelines_map.items()
        }

        pending_inputs: Dict[str, List[DataPacket]] = {pid: [] for pid in pipelines_map.keys()}
        received_counts: Dict[str, int] = {pid: 0 for pid in pipelines_map.keys()}

        res_storage = self._init_storage(entry_pipelines[0], run_id, None)
        task_queue = deque((pipeline_id, initial_packets) for pipeline_id in entry_pipelines)
        final_results: List[DataPacket] = []

        while task_queue:
            pipeline_id, packets = task_queue.popleft()
            if pipeline_id not in pipelines_map:
                print(f"  [!] Pipeline {pipeline_id} not found.")
                continue

            is_terminal = pipeline_id in terminal_pipelines
            results = await self.execute_run(
                pipeline_id,
                run_id,
                packets,
                res_storage=res_storage,
                parent_node_id=pipeline_id,
                is_final_branch=is_terminal,
                flush_on_complete=False,
                phase_num=phase_map.get(pipeline_id, 1)
            )

            if is_terminal:
                final_results.extend(results)

            for src_id, dst_id in self.workspace.edges:
                if src_id != pipeline_id:
                    continue

                if join_required.get(dst_id) and in_degree.get(dst_id, 0) > 1:
                    pending_inputs[dst_id].extend(results)
                    received_counts[dst_id] += 1
                    if received_counts[dst_id] == in_degree[dst_id]:
                        task_queue.append((dst_id, pending_inputs[dst_id]))
                        pending_inputs[dst_id] = []
                else:
                    task_queue.append((dst_id, results))

        res_storage.flush()
        res_storage.update_metadata(status="completed", end_time=time.time())
        print(f"[*] Run {run_id} finished.")
        return final_results

    async def execute_run(self, pipeline_id: str, run_id: str, initial_packets: List[DataPacket], res_storage: Optional[ResultStorage] = None, parent_node_id: str = "", is_final_branch: bool = False, flush_on_complete: bool = True, phase_num: int = 1) -> List[DataPacket]:
        pipeline = self._get_pipeline_by_id(pipeline_id)
        if not pipeline:
            print(f"[!] Pipeline {pipeline_id} not found.")
            return []

        print(f"[*] Starting Fan-out Engine for: {pipeline.name} ({run_id})")
        
        res_storage = self._init_storage(pipeline_id, run_id, res_storage)

        nodes_map = self._build_nodes_map(pipeline)
        entry_nodes = self._find_entry_nodes(pipeline)
        terminal_nodes = set(self._find_terminal_nodes(pipeline))

        node_in_degree: Dict[str, int] = {node.id: 0 for node in pipeline.nodes}
        for src_id, dst_id in pipeline.edges:
            if dst_id in node_in_degree:
                node_in_degree[dst_id] += 1

        join_required: Dict[str, bool] = {}
        for node_id, node in nodes_map.items():
            tool = self.config.get_tool(node.tool)
            join_required[node_id] = bool(tool and tool.input_mode == "merge_inputs" and node_in_degree.get(node_id, 0) > 1)

        pending_inputs: Dict[str, List[DataPacket]] = {node_id: [] for node_id in nodes_map.keys()}
        received_counts: Dict[str, int] = {node_id: 0 for node_id in nodes_map.keys()}

        task_queue = deque((node_id, initial_packets) for node_id in entry_nodes)
        final_pipeline_results: List[DataPacket] = []

        while task_queue:
            node_id, packets = task_queue.popleft()
            node = nodes_map.get(node_id)
            if not node:
                continue

            results: List[DataPacket] = []
            if node.tool:
                storage_node_id = self._storage_node_id(pipeline_id, node.tool, phase_num, is_final_branch)
                results = await self._run_tool_node(node, run_id, packets, storage_node_id, res_storage)
            else:
                print(f"  [!] Node {node_id} has no tool configured.")

            if node_id in terminal_nodes:
                final_pipeline_results.extend(results)

            for src_id, dst_id in pipeline.edges:
                if src_id == node_id:
                    if join_required.get(dst_id):
                        pending_inputs[dst_id].extend(results)
                        received_counts[dst_id] += 1
                        if received_counts[dst_id] == node_in_degree.get(dst_id, 0):
                            task_queue.append((dst_id, pending_inputs[dst_id]))
                            pending_inputs[dst_id] = []
                    else:
                        task_queue.append((dst_id, results))

        if flush_on_complete:
            res_storage.flush()
            res_storage.update_metadata(status="completed", end_time=time.time())
            print(f"[*] Run {run_id} finished.")
        
        return final_pipeline_results
