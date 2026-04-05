import asyncio
from itertools import count
import os
import sys
import time
from typing import List

sys.path.append(os.path.dirname(os.path.dirname(__file__)))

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

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        results: List[DataPacket] = []
        for packet in data:
            if not packet.is_chunked:
                results.append(packet)
                continue

            seen = set()
            unique_items = []
            for item in packet.value:
                key = tuple(sorted(item.items()))
                if key in seen:
                    continue
                seen.add(key)
                unique_items.append(item)

            for item in unique_items:
                results.append(self.create_result(
                    parent_packet=packet,
                    types=packet.types,
                    value=item
                ))
        return results


class RawInputLoader(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.raw_input_loader",
            description="Convert raw_input list into a single chunked domain packet.",
            input_mode="unrolled",
            input_types=["raw_input"],
            output_types=["domain"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        results: List[DataPacket] = []
        for packet in data:
            raw = packet.value.get("raw_input", [])
            if isinstance(raw, str):
                raw_list = [r.strip() for r in raw.split(",") if r.strip()]
            else:
                raw_list = list(raw)

            for item in raw_list:
                results.append(self.create_result(
                    parent_packet=packet,
                    types=["domain"],
                    value={"domain": item}
                ))
        return results


class NormalTool(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.normal",
            description="Processes individual items after unchunking.",
            input_mode="unrolled",
            input_types=["domain"],
            output_types=["url"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        results: List[DataPacket] = []
        for packet in data:
            domain = packet.value.get("domain")
            results.append(self.create_result(
                parent_packet=packet,
                types=["url"],
                value={"url": f"https://{domain}"}
            ))
        return results


class SinkTool(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="demo.sink",
            description="Collects results without modifying them.",
            input_mode="merge_inputs",
            input_types=["*"],
            output_types=["report"]
        )

    def execute(self, run_id: str, data: List[DataPacket]) -> List[DataPacket]:
        logger.info(f"Sink received {len(data)} packets.")
        # Create a report packet referencing the first input packet as parent
        parent = data[0] if data else None
        if not parent:
            return []
        
        return [self.create_result(
            parent_packet=parent,
            types=["report"],
            value={"total": len(data)}
        )]


async def main() -> None:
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

    tools = [RawInputLoader(), DedupeChunkTool(), NormalTool(), SinkTool()]
    config = Config(tools=tools, min_count_to_be_chunked=2, chunk_size=2)

    engine = PipelineOrchestrator(
        workflow=workflow,
        config=config,
        storage_factory=lambda ws_id, run_id: ResultStorage(ws_id, run_id)
    )

    initial_packets = [
        DataPacket(
            types=["raw_input"],
            value={
                "raw_input": [
                    "alpha.com",
                    "alpha.com",
                    "beta.com",
                    "gamma.com",
                    "delta.com",
                    "epsilon.com",
                    "zeta.com",
                    "eta.com",
                    "theta.com",
                    "iota.com",
                    "kappa.com",
                    "lambda.com",
                    "mu.com",
                    "nu.com",
                    "xi.com",
                    "omicron.com",
                    "pi.com",
                    "rho.com",
                    "sigma.com",
                    "tau.com"
                ]
            }
        )
    ]

    run_id = f"run_{int(time.time())}"
    await engine.execute_workflow(run_id, initial_packets)

    results_dir = os.path.join("results", workflow.id, run_id, "nodes")
    logger.success(f"Run complete. Results in: {results_dir}")


if __name__ == "__main__":
    asyncio.run(main())
