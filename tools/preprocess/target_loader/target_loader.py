from core.tool import BasePipelineTool
import re
class TargetLoader(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.preprocess.target_loader", 
            description="Process rough user inputs, parse files, and load into DataPackets.", 
            input_mode="unrolled",
            input_types=["raw_input"],
            output_types=["ip"]
        )

    def run(self):
        raw_input_string = self.get_raw_input()
        self.log(f"Loading targets from raw inputs...")
        
        # Split by lines and filter empty ones
        lines = [line.strip() for line in raw_input_string.splitlines() if line.strip()]
        
        for line in lines:
            # Simple heuristic for demo: if it has dots, it's likely a domain/ip/url
            # regex for ip
            if re.match(r"^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$", line):
                self.add_result({"ip": line})