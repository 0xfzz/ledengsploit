from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from typing import List
from core.config import Config
from core.container import Container
from core.engine import PipelineEngine
from core.models import ToolSchema, WorkflowSchema, DataPacket
from core.storage import ResultStorage, WorkflowStorage
import time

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
