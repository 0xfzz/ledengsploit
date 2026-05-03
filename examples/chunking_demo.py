import asyncio
import os
import sys
import time
from typing import List

# Ensure project root is in path
sys.path.append(os.getcwd())

from core.config import Config
from core.orchestrator import PipelineOrchestrator
from core.models import DataPacket, PipelineNodeSchema, PipelineSchema, WorkflowSchema
from core.storage import ResultStorage
from core.tool import BasePipelineTool
from core.logger import logger


class DedupeChunkTool(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.dedupe_chunk",
            description="Deduplicate items by merging all inputs into one list.",
            input_mode="merge_inputs",
            input_types=["domain"],
            output_types=["domain"]
        )

    def run(self):
        domains = self.get_inputs(type="domain")
        seen = set()
        for domain in domains:
            if domain not in seen:
                self.add_result({"domain": domain})
                seen.add(domain)


class RawInputLoader(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.raw_input_loader",
            description="Convert raw_input list into individual domain packets.",
            input_mode="unrolled",
            input_types=["raw_input"],
            output_types=["domain"]
        )

    def run(self):
        # raw_input is expected to be a list or a comma-separated string
        raw_values = self.get_inputs(type="raw_input")
        for raw in raw_values:
            if isinstance(raw, str):
                items = [r.strip() for r in raw.split(",") if r.strip()]
            elif isinstance(raw, list):
                items = raw
            else:
                items = [str(raw)]
                
            for item in items:
                self.add_result({"domain": item})


class NormalTool(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.normal",
            description="Processes individual items after unchunking.",
            input_mode="unrolled",
            input_types=["domain"],
            output_types=["url"]
        )

    def run(self):
        domains = self.get_inputs(type="domain")
        for domain in domains:
            self.add_result({"url": f"https://{domain}"})


class SinkTool(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.sink",
            description="Collects results and counts them.",
            input_mode="merge_inputs",
            input_types=["*"],
            output_types=["report"]
        )

    def run(self):
        inputs = self.get_inputs() # Get all raw input dicts
        self.add_result({"report": {"total_received": len(inputs)}})


async def main() -> None:
    # 1. Define Workflow
    workflow = WorkflowSchema(
        id="wf_demo",
        name="Chunking Demo Workflow",
        pipelines=[
            PipelineSchema(
                id="pipe_prep",
                name="Prep",
                type="pre_processor_pipeline",
                nodes=[
                    PipelineNodeSchema(id="loader", tool="demo.raw_input_loader"),
                    PipelineNodeSchema(id="dedupe", tool="demo.dedupe_chunk")
                ],
                edges=[["loader", "dedupe"]]
            ),
            PipelineSchema(
                id="pipe_normal",
                name="Normal",
                type="pipeline",
                nodes=[PipelineNodeSchema(id="normal", tool="demo.normal")],
                edges=[]
            ),
            PipelineSchema(
                id="pipe_post",
                name="Post",
                type="post_processor_pipeline",
                nodes=[PipelineNodeSchema(id="sink", tool="demo.sink")],
                edges=[]
            )
        ],
        edges=[
            ["pipe_prep", "pipe_normal"],
            ["pipe_normal", "pipe_post"]
        ]
    )

    # 2. Configure Environment
    tools = [RawInputLoader(), DedupeChunkTool(), NormalTool(), SinkTool()]
    # min_count_to_be_chunked=2 means if we have 2+ results, they become a chunk
    # chunk_size=2 means each chunk packet holds 2 items
    config = Config(tools=tools, min_count_to_be_chunked=2, chunk_size=2)

    orchestrator = PipelineOrchestrator(
        workflow=workflow,
        config=config,
        storage_factory=lambda ws_id, run_id: ResultStorage(ws_id, run_id)
    )

    # 3. Prepare Initial Data using Interactive API
    initial_packets = [
        DataPacket(types=[])
        .add_data("raw_input", [
            "alpha.com", "alpha.com", "beta.com", "gamma.com", "delta.com",
            "epsilon.com", "zeta.com", "eta.com", "theta.com", "iota.com",
            "kappa.com", "lambda.com", "mu.com", "nu.com", "xi.com",
            "omicron.com", "pi.com", "rho.com", "sigma.com", "tau.com"
        ])
    ]

    # 4. Execute
    run_id = f"run_{int(time.time())}"
    logger.info(f"--- Starting Chunking Demo (Run ID: {run_id}) ---")
    await orchestrator.execute_workflow(run_id, initial_packets)

    # 5. Finalize
    results_dir = os.path.join("results", workflow.id, run_id, "nodes")
    logger.success(f"--- Demo Complete ---")
    logger.info(f"Results stored in: {results_dir}")


if __name__ == "__main__":
    asyncio.run(main())
