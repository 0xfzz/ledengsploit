from typing import List, Callable, Optional
from core.models import WorkflowSchema, DataPacket
from core.config import Config
from core.storage import ResultStorage
from core.orchestrator import PipelineOrchestrator

class PipelineEngine:
    """
    Backward-compatible wrapper for the modular PipelineOrchestrator.
    New code should prefer using PipelineOrchestrator directly.
    """
    def __init__(self, workflow: WorkflowSchema, config: Config, 
                 result_storage_factory: Callable[[str, str], ResultStorage]):
        self.orchestrator = PipelineOrchestrator(workflow, config, result_storage_factory)

    async def execute_workflow(self, run_id: str, initial_packets: List[DataPacket]) -> List[DataPacket]:
        return await self.orchestrator.execute_workflow(run_id, initial_packets)

    async def execute_run(self, pipeline_id: str, run_id: str, initial_packets: List[DataPacket], 
                          result_storage: Optional[ResultStorage] = None, parent_node_id: str = "", 
                          is_final_branch: bool = False, flush_on_complete: bool = True, 
                          phase_number: int = 1) -> List[DataPacket]:
        """Maps to the new execute_pipeline method."""
        return await self.orchestrator.execute_pipeline(
            pipeline_id, run_id, initial_packets, 
            storage=result_storage, 
            is_final=is_final_branch, 
            phase_number=phase_number, 
            flush=flush_on_complete
        )
