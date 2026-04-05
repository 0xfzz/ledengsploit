from typing import List, Union
from core.models import DataPacket, ParentReference
from core.tool import BasePipelineTool

class TargetLoader(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.preprocess.target_loader", 
            description="Process rough user inputs, parse files, and load into DataPackets.", 
            can_parallel=True,
            input_types=["raw_input"],
            output_types=["domain", "url", "ip"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        # Imagine this reading an S3 file or parsing raw string inputs
        results = []
        for packet in data:
            raw = packet.value.get("raw_input", [])
            if isinstance(raw, str):
                targets = [t.strip() for t in raw.split(",") if t.strip()]
            else:
                targets = raw
                
            for t in targets:
                # Basic heuristics for the mock:
                if t.startswith("http"):
                    types = ["url"]
                    val = {"url": t}
                else:
                    types = ["domain"]
                    val = {"domain": t}
                    
                results.append(self.create_result(
                    parent_packet=packet,
                    types=types,
                    value=val
                ))
        return results