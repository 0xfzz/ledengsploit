from typing import List
from core.models import DataPacket
from core.tool import BasePipelineTool
from core.logger import logger

class Subfinder(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.recon.subfinder", 
            description="Finds subdomains for a given domain using passive online sources.", 
            input_mode="unrolled",
            input_types=["domain"],
            output_types=["subdomain"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        # data is a list of domains
        results = []
        for packet in data:
            domain = packet.value.get("domain", "unknown.com")
            logger.tool(run_id, f"Subfinder scanning: {domain}")
            # Mock results
            for sub in ["api", "www", "dev"]:
                results.append(self.create_result(
                    parent_packet=packet,
                    types=["subdomain"],
                    value={"subdomain": f"{sub}.{domain}"}
                ))
        return results
