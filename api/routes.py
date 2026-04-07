from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import StreamingResponse
from typing import List, Dict, Any
from core.config import Config
from core.container import Container
from core.engine import PipelineEngine
from core.models import ToolSchema, WorkflowSchema, DataPacket
from core.storage import ResultStorage, WorkflowStorage
import time
import json
import asyncio
import os

router = APIRouter()

@router.get("/tools", response_model=List[ToolSchema])
@inject
def get_tools(config: Config = Depends(Provide[Container.config])):
    return [
        ToolSchema(
            tool_id=t.tool_id,
            description=t.description,
            input_mode=t.input_mode,
            input_types=t.input_types,
            output_types=t.output_types,
        )
        for t in config.get_all_tools()
    ]

@router.get("/workflows", response_model=List[WorkflowSchema])
@inject
def get_workflows(storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    return storage.load_all()

@router.post("/workflows", response_model=WorkflowSchema)
@inject
def create_workflow(wf: WorkflowSchema, storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    storage.upsert(wf)
    return wf

@router.get("/workflows/{wf_id}", response_model=WorkflowSchema)
@inject
def get_workflow(wf_id: str, storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    wf = storage.get_by_id(wf_id)
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return wf

# Trigger Workflow execution
@router.post("/workflows/{wf_id}/execute")
@inject
async def execute_workflow_run(
    wf_id: str,
    background_tasks: BackgroundTasks,
    initial_data: DataPacket = None,
    storage: WorkflowStorage = Depends(Provide[Container.workflow_storage]),
    engine_factory=Depends(Provide[Container.pipeline_engine_factory.provider]),
):
    wf = storage.get_by_id(wf_id)
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")

    run_id = f"run_{int(time.time())}"
    engine: PipelineEngine = engine_factory(workflow=wf)

    # Use default initial data if none provided (e.g. from UI "Run" button)
    data_to_run = [initial_data] if initial_data else []

    # Run in background to be interactive
    background_tasks.add_task(engine.execute_workflow, run_id, data_to_run)

    return {
        "status": "started",
        "run_id": run_id,
        "workflow_id": wf_id
    }

@router.get("/workflows/{wf_id}/runs/{run_id}/results/{node_id}")
@inject
def get_node_results(
    wf_id: str,
    run_id: str,
    node_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    res_storage: ResultStorage = result_storage_factory(workflow_id=wf_id, run_id=run_id)
    results = res_storage.get_results(node_id)
    return {"node_id": node_id, "count": len(results), "data": results}

@router.get("/workflows/{wf_id}/runs/{run_id}/logs")
@inject
def get_run_logs(
    wf_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    res_storage: ResultStorage = result_storage_factory(workflow_id=wf_id, run_id=run_id)
    return res_storage.get_logs()

@router.get("/workflows/{wf_id}/runs/{run_id}/logs/stream")
@inject
async def stream_run_logs(
    wf_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    res_storage: ResultStorage = result_storage_factory(workflow_id=wf_id, run_id=run_id)

    async def _streamer():
        async for log in res_storage.follow_logs():
            yield json.dumps(log) + "\n"

    return StreamingResponse(_streamer(), media_type="application/x-ndjson")

@router.get("/workflows/{wf_id}/runs/{run_id}/status")
@inject
def get_run_status(
    wf_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    res_storage: ResultStorage = result_storage_factory(workflow_id=wf_id, run_id=run_id)
    # Read status from metadata
    base_path = res_storage.base_path
    meta_file = os.path.join(base_path, "run_metadata.json")
    if not os.path.exists(meta_file):
        raise HTTPException(status_code=404, detail="Run metadata not found")
        
    with open(meta_file, "r") as f:
        meta = json.load(f)
        
    # We could also scan node files to see which ones are present
    nodes_path = res_storage.data_path
    completed_nodes = []
    if os.path.exists(nodes_path):
        for f in os.listdir(nodes_path):
            if f.endswith(".jsonl"):
                completed_nodes.append(f.replace(".jsonl", ""))

    return {
        "run_id": run_id,
        "status": meta.get("status", "unknown"),
        "completed_nodes": completed_nodes
    }
