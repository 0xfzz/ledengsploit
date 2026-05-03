import asyncio
import copy
from typing import Any, List
from core.config import Config
from core.models.packet import DataPacket
from core.storage import ResultStorage
from core.logger import ExecutionLogger
from .packet import PacketManager
from .monitor import monitor

class NodeTaskRunner:
    """Handles the execution of a single tool node."""
    
    @staticmethod
    async def run_node(node: Any, run_id: str, packets: List[DataPacket], storage_id: str, 
                       storage: ResultStorage, config: Config, pipeline_id: str,
                       workflow_id: str = "") -> List[DataPacket]:
        monitor.update_tasks(node.id, 1)      # Mark tool as active
        monitor.update_tasks(pipeline_id, 1) # Mark pipeline as active
        try:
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
                local_tool.set_context(local_run_id, input_packets, tool_logger, workflow_id=workflow_id)
                local_tool.run()
                
                # Identify parent for stamping
                parent_id = input_packets[0].id if input_packets else None
                
                # Orchestrator Stamping: Wrap raw results into DataPackets
                results = []
                for result in local_tool.get_results():
                    packet = DataPacket(
                        parent_id=parent_id, 
                        types=local_tool.output_types, 
                        value=result
                    )
                    if input_packets:
                        packet.attribute.update(input_packets[0].attribute)
                    results.append(packet)
                return results

            # 3. Parallel Execution
            loop_tasks = [
                asyncio.to_thread(run_stamped, f"{run_id}:{storage_id}:{index}", [packet])
                for index, packet in enumerate(inputs)
            ]
            batch = await asyncio.gather(*loop_tasks)
            results = [item for sub_list in batch for item in sub_list]

            final_results = PacketManager.auto_chunk(results, config)
            storage.append_results(storage_id, final_results)
            
            count = len(final_results) if final_results else 0
            tool_logger.success(f"Generated {count} results")
            
            return final_results
        finally:
            monitor.update_tasks(node.id, -1)
            monitor.update_tasks(pipeline_id, -1)
