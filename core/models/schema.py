from pydantic import BaseModel, Field
from typing import Optional, List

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
    input_types: List[str] = Field(default_factory=list)
    output_types: List[str] = Field(default_factory=list)

class WorkflowSchema(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    created_at: Optional[float] = None
    updated_at: Optional[float] = None
    raw_input_source: Optional[str] = None
    pipelines: List[PipelineSchema] = Field(default_factory=list)
    edges: List[list] = Field(default_factory=list)  # List of [source_pipeline_id, target_pipeline_id]

    def get_pipeline_ids_by_type(self, pipeline_type: str) -> set:
        """Returns a set of pipeline IDs matching the specified type."""
        return {pipeline.id for pipeline in self.pipelines if pipeline.type == pipeline_type}
