from core.tool import BasePipelineTool

class Subfinder(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.recon.subfinder", 
            description="Finds subdomains for a given domain using passive online sources.", 
            input_mode="unrolled",
            input_types=["domain"],
            output_types=["subdomain"]
        )

    def run(self):
        domains = self.get_inputs(type="domain")
        for domain in domains:
            self.log(f"Subfinder scanning: {domain}")
            # Mock results
            for subdomain_prefix in ["api", "www", "dev"]:
                self.add_result({"subdomain": f"{subdomain_prefix}.{domain}"})
