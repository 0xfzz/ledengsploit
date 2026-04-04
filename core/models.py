from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class DataPacket(BaseModel):
    types: List[str]  # ["subdomain", "ip_address", "port"]
    value: Dict[str, Any] # {"subdomain": "api.tesla.com", "ip_address": "1.2.3.4"}
    attribute: Dict[str, Any] = Field(default_factory=dict) # {"username": "admin", "password": "password123"}

class ToolSchema(BaseModel):
    tool_id: str
    description: str
    can_parallel: bool
    input_types: List[str]
    output_types: List[str]

class PipelineNodeSchema(BaseModel):
    id: str
    tool: Optional[str] = None         # Used if it's a single tool
    pipeline_id: Optional[str] = None  # Used if it's grouping another pipeline

class PipelineSchema(BaseModel):
    id: str
    name: str
    nodes: List[PipelineNodeSchema] = Field(default_factory=list)
    edges: List[list] = Field(default_factory=list)  # List of [source_node_id, target_node_id]

class WorkspaceSchema(BaseModel):
    id: str
    name: str
    pipelines: List[PipelineSchema] = Field(default_factory=list)

class RunMetadata(BaseModel):
    run_id: str
    workspace_id: str
    pipeline_id: str
    start_time: float
    status: str = "running"
    config: Dict[str, Any] = Field(default_factory=dict)
