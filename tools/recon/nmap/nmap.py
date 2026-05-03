import nmap
from core.tool import BasePipelineTool

class Nmap(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.recon.nmap", 
            description="Finds open ports for a given ip using passive online sources.", 
            input_mode="unrolled",
            input_types=["ip"],
            output_types=["port", "service"]
        )

    def run(self):
        ip_addresses = self.get_inputs(type="ip")
        for ip in ip_addresses:
            self.log(f"Nmap scanning: {ip}")
            # Mock results
            nmap_scanner = nmap.PortScanner()
            nmap_scanner.scan(ip, '1-10000')
            for port in nmap_scanner[ip]['tcp']:
                self.add_result({"port": port, "service": nmap_scanner[ip]['tcp'][port]['name']})
