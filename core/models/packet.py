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

    def add_type(self, data_types: Union[str, List[str]]) -> 'DataPacket':
        """Safely adds one or more new types to the packet's type list."""
        if isinstance(data_types, str):
            data_types = [data_types]
            
        for data_type in data_types:
            if data_type not in self.types:
                self.types.append(data_type)
        return self

    def add_data(self, data_type: str, content: Any) -> 'DataPacket':
        """Adds or updates data in the packet. Automatically registers the type."""
        self.add_type(data_type)
        
        if self.is_chunked:
            # For chunked packets, we add to the last item or create first item
            if not isinstance(self.value, list) or not self.value:
                self.value = [{}]
            self.value[-1][data_type] = content
        else:
            if not isinstance(self.value, dict):
                self.value = {}
            self.value[data_type] = content
            
        return self

    def get_data(self, data_type: str) -> Any:
        """Retrieves data for a specific type. Returns the latest entry if chunked."""
        if self.is_chunked:
            if isinstance(self.value, list) and self.value:
                return self.value[-1].get(data_type)
        elif isinstance(self.value, dict):
            return self.value.get(data_type)
        return None

    def set_attribute(self, key: str, value: Any) -> 'DataPacket':
        """Sets a metadata attribute on the packet."""
        self.attribute[key] = value
        return self
