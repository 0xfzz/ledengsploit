from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional

from core.models import DataPacket
from core.logger import logger


class BasePipelineTool(ABC):
    def __init__(
        self, 
        tool_id: str, 
        description: str, 
        input_mode: str = "unrolled",
        input_types: List[str] = None,
        output_types: List[str] = None
    ):
        self._tool_id = tool_id
        self._description = description
        self._input_mode = input_mode
        self._input_types: List[str] = input_types or []
        self._output_types: List[str] = output_types or []
        
        # Runtime context (set by orchestrator)
        self._run_id: str = ""
        self._input_packets: List[DataPacket] = []
        self._results: List[Dict[str, Any]] = []

    @property
    def tool_id(self) -> str:
        """Unique identifier for the tool."""
        return self._tool_id

    @property
    def description(self) -> str:
        """Description of the tool."""
        return self._description

    @property
    def input_mode(self) -> str:
        """Controls how inputs are prepared before execution."""
        return self._input_mode

    @property
    def input_types(self) -> List[str]:
        """List of input types this tool accepts."""
        return self._input_types

    @property
    def output_types(self) -> List[str]:
        """List of output types this tool produces."""
        return self._output_types

    def set_context(self, run_id: str, data: List[DataPacket]):
        """Sets the execution context (inputs) for the tool."""
        self._run_id = run_id
        self._input_packets = data
        self._results = []

    def get_inputs(self, type: Optional[str] = None) -> List[Any]:
        """
        Extracts values from the input context based on the Key-Matches-Type schema.
        If 'type' is provided, returns values matching that key.
        """
        values = []
        for p in self._input_packets:
            # Handle both single and chunked values
            items = p.value if p.is_chunked and isinstance(p.value, list) else [p.value]
            for item in items:
                if not isinstance(item, dict):
                    continue
                if type:
                    if type in item:
                        values.append(item[type])
                else:
                    values.append(item)
        return values

    def add_result(self, data: Dict[str, Any]):
        """
        Submits a raw result to the output list.
        The Orchestrator will later wrap these in DataPackets and apply lineage 'stamping'.
        """
        self._results.append(data)

    def log(self, message: str):
        """Standard centralized logging for tool progress."""
        logger.tool(self._run_id, message)

    def log_error(self, message: str):
        """Standard centralized logging for tool errors."""
        logger.error(f"[{self._tool_id}] {message}")

    def log_warning(self, message: str):
        """Standard centralized logging for tool warnings."""
        logger.warning(f"[{self._tool_id}] {message}")

    def get_results(self) -> List[Dict[str, Any]]:
        """Used by the Orchestrator to retrieve results for stamping."""
        return self._results

    @abstractmethod
    def run(self):
        """
        Execute the tool logic.
        Tool developers should use self.get_inputs() and self.add_result().
        """
        pass
