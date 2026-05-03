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
        all_data = self.get_inputs()
        self.log(f"Formatting {len(all_data)} findings...")

        # Export raw findings as a JSON artifact
        self.save_to_file("findings", all_data, file_type="json")

        # Key-Matches-Type: "report"
        self.add_result({
            "report": {
                "total_findings": len(all_data),
                "status": "completed"
            }
        })