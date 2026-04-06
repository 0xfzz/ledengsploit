from core.tool import BasePipelineTool

class JSONFormatter(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.postprocess.formatter", 
            description="Format entire toolchain results globally, deduplicate, and emit standard JSON.", 
            input_mode="merge_inputs",
            input_types=["*"],
            output_types=["report"]
        )

    def run(self):
        # input_mode="merge_inputs" means get_inputs() returns the entire list of findings
        all_data = self.get_inputs()
        
        # Key-Matches-Type: "report"
        self.add_result({
            "report": {
                "total_findings": len(all_data), 
                "status": "completed"
            }
        })