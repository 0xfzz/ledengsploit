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
