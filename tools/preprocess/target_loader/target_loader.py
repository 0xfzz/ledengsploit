from core.tool import BasePipelineTool

class TargetLoader(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.preprocess.target_loader", 
            description="Process rough user inputs, parse files, and load into DataPackets.", 
            input_mode="unrolled",
            input_types=["raw_input"],
            output_types=["domain", "url", "ip"]
        )

    def run(self):
        raw_inputs = self.get_inputs(type="raw_input")
        
        for raw in raw_inputs:
            if isinstance(raw, str):
                targets = [t.strip() for t in raw.split(",") if t.strip()]
            else:
                targets = raw
                
            for t in targets:
                # Key-Matches-Type schema
                if t.startswith("http"):
                    val = {"url": t}
                else:
                    val = {"domain": t}
                    
                self.add_result(val)