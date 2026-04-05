import asyncio
from typing import Any, List
from core.config import Config
from core.models.packet import DataPacket
from core.storage import ResultStorage
from core.logger import logger
from .packet import PacketManager

class NodeTaskRunner:
    """Handles the execution of a single tool node."""
    
    @staticmethod
    async def run_node(node: Any, run_id: str, packets: List[DataPacket], storage_id: str, 
                       storage: ResultStorage, config: Config) -> List[DataPacket]:
        tool = config.get_tool(node.tool)
        if not tool:
            logger.error(f"Tool {node.tool} not found.")
            return []

        logger.tool(storage_id, f"Processing {len(packets)} packets")
        
        # 1. Prepare Inputs
        if tool.input_mode == "merge_inputs":
            inputs = PacketManager.merge(packets)
        elif tool.input_mode == "chunked":
            inputs = packets
        else: # unrolled
            inputs = PacketManager.expand(packets)

        # 2. Parallel Execution
        loop_tasks = [
            asyncio.to_thread(tool.execute, f"{run_id}:{storage_id}:{i}", [p])
            for i, p in enumerate(inputs)
        ]
        batch = await asyncio.gather(*loop_tasks)
        results = [item for sub in batch for item in sub]

        # 3. Post-process (Auto-chunking)
        final_results = PacketManager.auto_chunk(results, config)
        storage.append_results(storage_id, final_results)
        return final_results
