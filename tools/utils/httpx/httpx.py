from typing import List
from core.models import DataPacket
from core.tool import BasePipelineTool
from core.logger import logger

class Httpx(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.utils.httpx", 
            description="Fast and multi-purpose HTTP toolkit to probe subdomains.", 
            input_mode="unrolled",
            input_types=["subdomain"],
            output_types=["url", "status_code"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        # data is a list of subdomains
        results = []
        for packet in data:
            subdomain = packet.value.get("subdomain", "unknown")
            logger.tool(run_id, f"Httpx probing: {subdomain}")
            # Mock results
            results.append(self.create_result(
                parent_packet=packet,
                types=["url", "status_code"],
                value={"status_code": 200, "url": f"https://{subdomain}"}
            ))
        return results
