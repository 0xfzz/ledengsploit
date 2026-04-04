from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from typing import List
from core.config import Config
from core.container import Container
from core.engine import PipelineEngine
from core.models import ToolSchema, WorkspaceSchema, DataPacket
from core.storage import ResultStorage, WorkspaceStorage
import time

router = APIRouter()

@router.get("/tools", response_model=List[ToolSchema])
@inject
def get_tools(config: Config = Depends(Provide[Container.config])):
    return [
        ToolSchema(
            tool_id=t.tool_id,
            description=t.description,
            can_parallel=t.can_parallel,
            input_types=t.input_types,
            output_types=t.output_types,
        )
        for t in config.get_all_tools()
    ]

@router.get("/workspaces", response_model=List[WorkspaceSchema])
@inject
def get_workspaces(storage: WorkspaceStorage = Depends(Provide[Container.workspace_storage])):
    return storage.load_all()

@router.post("/workspaces", response_model=WorkspaceSchema)
@inject
def create_workspace(ws: WorkspaceSchema, storage: WorkspaceStorage = Depends(Provide[Container.workspace_storage])):
    storage.upsert(ws)
    return ws

@router.get("/workspaces/{ws_id}", response_model=WorkspaceSchema)
@inject
def get_workspace(ws_id: str, storage: WorkspaceStorage = Depends(Provide[Container.workspace_storage])):
    ws = storage.get_by_id(ws_id)
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return ws

# Trigger Pipeline execution
@router.post("/workspaces/{ws_id}/execute/{pipe_id}")
@inject
async def execute_run(
    ws_id: str,
    pipe_id: str,
    initial_data: DataPacket,
    background_tasks: BackgroundTasks,
    storage: WorkspaceStorage = Depends(Provide[Container.workspace_storage]),
    engine_factory=Depends(Provide[Container.pipeline_engine_factory.provider]),
):
    ws = storage.get_by_id(ws_id)
    if not ws:
        raise HTTPException(status_code=404, detail="Workspace not found")
    
    run_id = f"run_{int(time.time())}"
    engine: PipelineEngine = engine_factory(workspace=ws)
    
    # Run in background to be interactive
    background_tasks.add_task(engine.execute_run, pipe_id, run_id, [initial_data])
    
    return {
        "status": "started",
        "run_id": run_id,
        "workspace_id": ws_id,
        "pipeline_id": pipe_id
    }

@router.get("/workspaces/{ws_id}/runs/{run_id}/results/{node_id}")
@inject
def get_node_results(
    ws_id: str,
    run_id: str,
    node_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    res_storage: ResultStorage = result_storage_factory(workspace_id=ws_id, run_id=run_id)
    results = res_storage.get_results(node_id)
    return {"node_id": node_id, "count": len(results), "data": results}
