from typing import List, Dict, Any
from pydantic import BaseModel, Field
from .schema import WorkflowSchema, PipelineSchema, PipelineNodeSchema

class NodeLayout(BaseModel):
    id: str
    x: float
    y: float

class PipelineNodeFrontendSchema(PipelineNodeSchema):
    x: float = 0
    y: float = 0

class PipelineFrontendSchema(PipelineSchema):
    x: float = 0
    y: float = 0
    type: str = "pipeline"  # "pipeline", "input_source", etc.
    nodes: List[PipelineNodeFrontendSchema] = Field(default_factory=list)

class WorkflowFrontendSchema(WorkflowSchema):
    pipelines: List[PipelineFrontendSchema] = Field(default_factory=list)

class RunStatusSchema(BaseModel):
    run_id: str
    status: str
    node_status: Dict[str, str]
    orchestration_stats: Dict[str, Any]
