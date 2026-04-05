from abc import ABC, abstractmethod
from typing import List, Union, Dict, Any, Optional

from core.models import DataPacket, ParentReference


class BasePipelineTool(ABC):
    def __init__(
        self, 
        tool_id: str, 
        description: str, 
        can_parallel: bool,
        input_types: List[str] = None,
        output_types: List[str] = None
    ):
        self._tool_id = tool_id
        self._description = description
        self._can_parallel = can_parallel
        self._input_types: List[str] = input_types or []
        self._output_types: List[str] = output_types or []

    @property
    def tool_id(self) -> str:
        """Unique identifier for the tool."""
        return self._tool_id

    @property
    def description(self) -> str:
        """Description of the tool."""
        return self._description

    @property
    def can_parallel(self) -> bool:
        """If True, the tool handles multiple inputs in a single execution."""
        return self._can_parallel

    @property
    def input_types(self) -> List[str]:
        """List of input types this tool accepts."""
        return self._input_types

    @property
    def output_types(self) -> List[str]:
        """List of output types this tool produces."""
        return self._output_types

    def create_result(self, parent_packet: DataPacket, types: List[str], value: Dict[str, Any], filename_results: Optional[str] = None) -> DataPacket:
        """Helper to build a standardized result packet referencing its parent."""
        return DataPacket(
            parent=ParentReference(id=parent_packet.id, filename_results=filename_results),
            types=types,
            value=value,
            attribute=parent_packet.attribute.copy()
        )

    @abstractmethod
    def execute(self, run_id: str, data: Union[DataPacket, List[DataPacket]]) -> List[DataPacket]:
        """
        Execute the tool.
        Returns a list of DataPackets (each representing found target branches).
        """
        pass
