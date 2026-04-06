from core.tool import BasePipelineTool

class Httpx(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.utils.httpx", 
            description="Fast and multi-purpose HTTP toolkit to probe subdomains.", 
            input_mode="unrolled",
            input_types=["subdomain"],
            output_types=["url", "status_code"]
        )

    def run(self):
        subdomains = self.get_inputs(type="subdomain")
        for subdomain in subdomains:
            self.log(f"Httpx probing: {subdomain}")
            # Mock results: Keys match types
            self.add_result({
                "status_code": 200, 
                "url": f"https://{subdomain}"
            })
