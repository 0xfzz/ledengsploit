import uuid
from pydantic import BaseModel, Field, model_validator
from typing import Optional, List, Dict, Any, Union

class DataPacket(BaseModel):
    id: str = Field(default_factory=lambda: uuid.uuid4().hex)
    parent_id: Optional[str] = None  # Simplification: only ID, managed by orchestrator
    types: List[str]  # e.g. ["subdomain", "ip"]
    is_chunked: bool = False
    
    # Value must fulfill the "Key-Matches-Type" schema (e.g. {"subdomain": "...", "ip": "..."})
    value: Union[Dict[str, Any], List[Dict[str, Any]]] = Field(default_factory=dict)
    attribute: Dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode='after')
    def validate_strict_types(self) -> 'DataPacket':
        """Enforce Strict Validation: Keys in 'value' must match entries in 'types'."""
        items = self.value if self.is_chunked and isinstance(self.value, list) else [self.value]
        
        for item in items:
            if not isinstance(item, dict):
                continue
            for key in item.keys():
                if key not in self.types:
                    raise ValueError(f"Strict Validation Failed: Key '{key}' in value is not defined in types {self.types}")
        return self
