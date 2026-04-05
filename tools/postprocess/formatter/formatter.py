from typing import List, Union
from core.models import DataPacket, ParentReference
from core.tool import BasePipelineTool

class JSONFormatter(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.postprocess.formatter", 
            description="Format entire toolchain results globally, deduplicate, and emit standard JSON.", 
            can_parallel=True,
            input_types=["*"],
            output_types=["report"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        # Perform global deduplication or formatting
        # Here we just wrap them into a single report packet to mark the run as completed
        return [DataPacket(
            types=["report"],
            value={"total_findings": len(data), "status": "completed"}
        )]