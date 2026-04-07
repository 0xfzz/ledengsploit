import asyncio
import copy
from typing import Any, List
from core.config import Config
from core.models.packet import DataPacket
from core.storage import ResultStorage
from core.logger import ExecutionLogger
from .packet import PacketManager

class NodeTaskRunner:
    """Handles the execution of a single tool node."""
    
    @staticmethod
    async def run_node(node: Any, run_id: str, packets: List[DataPacket], storage_id: str, 
                       storage: ResultStorage, config: Config, pipeline_id: str) -> List[DataPacket]:
        tool_logger = ExecutionLogger(storage, run_id=run_id, pipeline_id=pipeline_id, tool_id=storage_id)
        original_tool = config.get_tool(node.tool)
        if not original_tool:
            tool_logger.error(f"Tool {node.tool} not found.")
            return []

        tool_logger.tool(f"Processing {len(packets)} packets")
        
        # 1. Prepare Inputs
        if original_tool.input_mode == "merge_inputs":
            inputs = PacketManager.merge(packets)
        elif original_tool.input_mode == "chunked":
            inputs = packets
        else: # unrolled
            inputs = PacketManager.expand(packets)

        # 2. Execution logic with Orchestrator Stamping
        def run_stamped(local_run_id: str, input_packets: List[DataPacket]) -> List[DataPacket]:
            # Create a thread-local copy of the tool instance to avoid state collision
            local_tool = copy.copy(original_tool)
            
            # Set context & Execute
            local_tool.set_context(local_run_id, input_packets)
            local_tool.run()
            
            # Identify parent for stamping
            parent_id = input_packets[0].id if input_packets else None
            
            # Orchestrator Stamping: Wrap raw results into DataPackets
            results = []
            for res in local_tool.get_results():
                results.append(DataPacket(
                    parent_id=parent_id,
                    types=local_tool.output_types,
                    value=res,
                    attribute=input_packets[0].attribute.copy() if input_packets else {}
                ))
            return results

        # 3. Parallel Execution
        loop_tasks = [
            asyncio.to_thread(run_stamped, f"{run_id}:{storage_id}:{i}", [p])
            for i, p in enumerate(inputs)
        ]
        batch = await asyncio.gather(*loop_tasks)
        results = [item for sub in batch for item in sub]

        # 4. Post-process (Auto-chunking)
        final_results = PacketManager.auto_chunk(results, config)
        storage.append_results(storage_id, final_results)
        return final_results
