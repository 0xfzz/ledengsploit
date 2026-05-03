from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Form, File, UploadFile
from fastapi.responses import StreamingResponse
from typing import List, Dict, Any, Optional
from core.config import Config
from core.container import Container
from core.engine import PipelineEngine
from core.models import ToolSchema, WorkflowSchema, WorkflowFrontendSchema, DataPacket, RunStatusSchema
from core.storage import ResultStorage, WorkflowStorage
from core.orchestrator.monitor import monitor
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
            tool_id=tool.tool_id,
            description=tool.description,
            input_mode=tool.input_mode,
            input_types=tool.input_types,
            output_types=tool.output_types,
        )
        for tool in config.get_all_tools()
    ]

@router.get("/workflows", response_model=List[WorkflowFrontendSchema])
@inject
def get_workflows(storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    return storage.load_all()

@router.post("/workflows")
@inject
async def create_workflow(
    workflow: WorkflowFrontendSchema,
    storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])
):
    """Initializes a new empty workflow (shell only)."""
    if storage.get_by_id(workflow.id):
        raise HTTPException(status_code=409, detail=f"Workflow with ID '{workflow.id}' already exists")
    
    storage.upsert(workflow)
    return workflow

@router.put("/workflows/{workflow_id}")
@inject
async def update_workflow(
    workflow_id: str,
    workflow: str = Form(...),
    input_content: Optional[str] = Form(None),
    storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])
):
    """Persists the full workflow layout and logic."""
    try:
        workflow_data = json.loads(workflow)
        workflow_obj = WorkflowFrontendSchema(**workflow_data)
        
        # ID renaming is not allowed
        if workflow_obj.id != workflow_id:
             raise HTTPException(status_code=400, detail="Workflow ID mismatch (renaming not allowed)")
             
        storage.upsert(workflow_obj, input_content=input_content)
        return workflow_obj
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid workflow data: {str(e)}")

@router.get("/workflows/{workflow_id}", response_model=WorkflowFrontendSchema)
@inject
def get_workflow(workflow_id: str, storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    workflow = storage.get_by_id(workflow_id)
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return workflow

@router.get("/workflows/{workflow_id}/input")
@inject
def get_workflow_input(workflow_id: str, storage: WorkflowStorage = Depends(Provide[Container.workflow_storage])):
    input_path = storage._get_input_path(workflow_id)
    if not os.path.exists(input_path):
        return {"content": ""}
    with open(input_path, "r") as file_handle:
        return {"content": file_handle.read()}

# Trigger Workflow execution
@router.post("/workflows/{workflow_id}/execute")
@inject
async def execute_workflow_run(
    workflow_id: str,
    background_tasks: BackgroundTasks,
    initial_data: Optional[DataPacket] = None,
    storage: WorkflowStorage = Depends(Provide[Container.workflow_storage]),
    engine_factory=Depends(Provide[Container.pipeline_engine_factory.provider]),
):
    workflow = storage.get_by_id(workflow_id)
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Structural Validation: Ensure a valid flow path exists
    # Pre-Processor -> Standard Stage (Middle) -> Post-Processor
    pre_processor_ids = workflow.get_pipeline_ids_by_type("pre_processor_pipeline")
    post_processor_ids = workflow.get_pipeline_ids_by_type("post_processor_pipeline")
    standard_stage_ids = workflow.get_pipeline_ids_by_type("pipeline")

    # Build Adjacency Lists (Directed Graph)
    adjacency_list = {pipeline.id: [] for pipeline in workflow.pipelines}
    reversed_adjacency_list = {pipeline.id: [] for pipeline in workflow.pipelines}
    for edge in workflow.edges:
        if len(edge) >= 2:
            source_id, target_id = edge[0], edge[1]
            if source_id in adjacency_list and target_id in adjacency_list:
                adjacency_list[source_id].append(target_id)
                reversed_adjacency_list[target_id].append(source_id)

    # Reachability analysis from Pre-Processors
    visited_from_pre = set()
    def traverse_forward(node_id):
        if node_id in visited_from_pre:
            return
        visited_from_pre.add(node_id)
        for neighbor_id in adjacency_list.get(node_id, []):
            traverse_forward(neighbor_id)
    
    for pre_id in pre_processor_ids:
        traverse_forward(pre_id)

    # Reachability analysis to Post-Processors (using reversed graph)
    reaches_post = set()
    def traverse_backward(node_id):
        if node_id in reaches_post:
            return
        reaches_post.add(node_id)
        for neighbor_id in reversed_adjacency_list.get(node_id, []):
            traverse_backward(neighbor_id)
    
    for post_id in post_processor_ids:
        traverse_backward(post_id)

    # A valid core chain must contain at least one Standard Stage 
    # that is reachable from Pre and can reach Post.
    valid_core_stages = standard_stage_ids & visited_from_pre & reaches_post
    
    validation_errors = []
    if not workflow.raw_input_source: 
        validation_errors.append("Missing input source")
    
    if not pre_processor_ids: validation_errors.append("Missing Pre-Processor")
    if not standard_stage_ids: validation_errors.append("Missing at least one Standard Stage")
    if not post_processor_ids: validation_errors.append("Missing Post-Processor")

    # Only check connectivity if basic structural components are present
    if pre_processor_ids and standard_stage_ids and post_processor_ids:
        if not (standard_stage_ids & visited_from_pre):
            validation_errors.append("Pre-Processor is not connected to any Standard Stage")
        if not (standard_stage_ids & reaches_post):
            validation_errors.append("Standard Stage is not connected to any Post-Processor")
        if not valid_core_stages:
            validation_errors.append("No complete flow path: Pre -> Middle -> Post")

    if validation_errors:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid Workflow Structure: {'; '.join(validation_errors)}"
        )

    # Prepare input data for execution (Orchestrator handles automatic sourcing from file if empty)
    execution_data = [initial_data] if initial_data else []

    # Initialize Engine and generate Run ID
    run_id = f"run_{int(time.time())}_{workflow_id}"
    monitor.reset()
    engine = engine_factory(workflow=workflow)

    # Execute in background
    background_tasks.add_task(engine.execute_workflow, run_id, execution_data)

    return {
        "status": "started",
        "run_id": run_id,
        "workflow_id": workflow_id
    }

@router.get("/workflows/{workflow_id}/runs")
@inject
def get_workflow_runs(workflow_id: str):
    """Get history of all runs for a specific workflow."""
    from core.storage import RESULTS_DIR
    workflow_results_dir = os.path.join(RESULTS_DIR, workflow_id)
    if not os.path.exists(workflow_results_dir):
        return []
    
    runs = []
    for run_id in os.listdir(workflow_results_dir):
        run_dir = os.path.join(workflow_results_dir, run_id)
        if not os.path.isdir(run_dir):
            continue
            
        metadata_file = os.path.join(run_dir, "run_metadata.json")
        if os.path.exists(metadata_file):
            try:
                with open(metadata_file, "r") as file_handle:
                    metadata = json.load(file_handle)
                    runs.append(metadata)
            except Exception:
                pass
                
    # Sort descending by start_time
    runs.sort(key=lambda x: x.get("start_time", 0), reverse=True)
    return runs

@router.get("/workflows/{workflow_id}/runs/{run_id}/results/{node_id}")
@inject
def get_node_results(
    workflow_id: str,
    run_id: str,
    node_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    result_storage: ResultStorage = result_storage_factory(workflow_id=workflow_id, run_id=run_id)
    results = result_storage.get_results(node_id)
    return {"node_id": node_id, "count": len(results), "data": results}

@router.get("/workflows/{workflow_id}/runs/{run_id}/logs")
@inject
def get_run_logs(
    workflow_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    result_storage: ResultStorage = result_storage_factory(workflow_id=workflow_id, run_id=run_id)
    return result_storage.get_logs()

@router.get("/workflows/{workflow_id}/runs/{run_id}/logs/stream")
@inject
async def stream_run_logs(
    workflow_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    result_storage: ResultStorage = result_storage_factory(workflow_id=workflow_id, run_id=run_id)

    async def _streamer():
        async for log in result_storage.follow_logs():
            yield json.dumps(log) + "\n"

    return StreamingResponse(_streamer(), media_type="application/x-ndjson")

@router.get("/workflows/{workflow_id}/runs/{run_id}/status", response_model=RunStatusSchema)
@inject
def get_run_status(
    workflow_id: str,
    run_id: str,
    result_storage_factory=Depends(Provide[Container.result_storage_factory.provider]),
):
    result_storage: ResultStorage = result_storage_factory(workflow_id=workflow_id, run_id=run_id)
    
    # Validate existence by checking metadata
    if not result_storage.get_metadata():
        raise HTTPException(status_code=404, detail="Run metadata not found")

    return result_storage.get_status_summary(monitor_snapshot=monitor.get_snapshot())
