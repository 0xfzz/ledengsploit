from pydantic import BaseModel, Field
from typing import Optional, Dict, Any

class RunMetadata(BaseModel):
    run_id: str
    workspace_id: str
    pipeline_id: str
    start_time: float
    status: str = "running"
    end_time: Optional[float] = None
    config: Dict[str, Any] = Field(default_factory=dict)
