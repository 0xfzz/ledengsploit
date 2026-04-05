import uuid
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Union

class ParentReference(BaseModel):
    id: str
    filename_results: Optional[str] = None

class DataPacket(BaseModel):
    id: str = Field(default_factory=lambda: uuid.uuid4().hex)
    parent: Optional[ParentReference] = None
    types: List[str]  # ["subdomain", "ip_address", "port"]
    is_chunked: bool = False
    value: Union[Dict[str, Any], List[Dict[str, Any]]] = Field(default_factory=dict) # List if is_chunked=True
    attribute: Dict[str, Any] = Field(default_factory=dict) # {"username": "admin", "password": "password123"}

class ToolSchema(BaseModel):
    tool_id: str
    description: str
    input_mode: str = "unrolled"
    input_types: List[str]
    output_types: List[str]

class PipelineNodeSchema(BaseModel):
    id: str
    tool: str

class PipelineSchema(BaseModel):
    id: str
    name: str
    type: str = "pipeline"             # "pipeline", "pre_processor_pipeline", or "post_processor_pipeline"
    nodes: List[PipelineNodeSchema] = Field(default_factory=list)
    edges: List[list] = Field(default_factory=list)  # List of [source_node_id, target_node_id]

class WorkspaceSchema(BaseModel):
    id: str
    name: str
    pipelines: List[PipelineSchema] = Field(default_factory=list)
    edges: List[list] = Field(default_factory=list)  # List of [source_pipeline_id, target_pipeline_id]

class RunMetadata(BaseModel):
    run_id: str
    workspace_id: str
    pipeline_id: str
    start_time: float
    status: str = "running"
    end_time: Optional[float] = None
    config: Dict[str, Any] = Field(default_factory=dict)
