import csv
import json
import os
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

from core.models import DataPacket
from core.logger import ExecutionLogger
from core.storage import FILES_DIR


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
        self._workflow_id: str = ""
        self._input_packets: List[DataPacket] = []
        self._results: List[Dict[str, Any]] = []
        self._logger: Optional[ExecutionLogger] = None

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

    def set_context(self, run_id: str, data: List[DataPacket], logger: Optional[ExecutionLogger] = None, workflow_id: str = ""):
        """Sets the execution context (inputs) for the tool."""
        self._run_id = run_id
        self._workflow_id = workflow_id
        self._input_packets = data
        self._results = []
        self._logger = logger

    def get_inputs(self, type: Optional[str] = None) -> List[Any]:
        """
        Extracts values from the input context based on the Key-Matches-Type schema.
        If 'type' is provided, returns values matching that key.
        """
        values = []
        for packet in self._input_packets:
            # Handle both single and chunked values
            items = packet.value if packet.is_chunked and isinstance(packet.value, list) else [packet.value]
            for item in items:
                if not isinstance(item, dict):
                    continue
                if type:
                    if type in item:
                        values.append(item[type])
                else:
                    values.append(item)
        return values

    def get_raw_input(self) -> str:
        """
        Extracts the 'raw_input' content as a single unified string.
        Guarantees a string return type, regardless of how the input is chunked or formatted.
        """
        raw_values = self.get_inputs(type="raw_input")
        
        # Flatten and convert all parts to string
        string_parts = []
        for value in raw_values:
            if isinstance(value, list):
                string_parts.extend([str(item) for item in value])
            else:
                string_parts.append(str(value))
                
        return "\n".join(string_parts)

    def save_to_file(self, filename: str, content: Any, file_type: str = "txt") -> str:
        """
        Saves content to results/files/{workflow_id}/{filename}.{file_type}.
        Returns the absolute file path.

        Supported file types:
          - 'json': Serializes content using json.dumps.
          - 'csv':  Expects List[Dict] and writes a CSV with headers.
          - 'txt', 'md': Writes content as a plain string.
        """
        output_directory = os.path.join(FILES_DIR, self._workflow_id or "unknown")
        os.makedirs(output_directory, exist_ok=True)

        file_path = os.path.join(output_directory, f"{filename}.{file_type}")

        if file_type == "json":
            with open(file_path, "w") as file_handle:
                json.dump(content, file_handle, indent=2)

        elif file_type == "csv":
            if not isinstance(content, list) or not content:
                raise ValueError("CSV content must be a non-empty List[Dict].")
            with open(file_path, "w", newline="") as file_handle:
                writer = csv.DictWriter(file_handle, fieldnames=content[0].keys())
                writer.writeheader()
                writer.writerows(content)

        else:  # txt, md, or any plain text format
            with open(file_path, "w") as file_handle:
                file_handle.write(str(content))

        self.log(f"Saved file: {file_path}")
        return file_path

    def add_result(self, data: Dict[str, Any]):
        """
        Submits a raw result to the output list.
        The Orchestrator will later wrap these in DataPackets and apply lineage 'stamping'.
        """
        self._results.append(data)

    def log(self, message: Any):
        """Standard centralized logging for tool progress. Automatically converts non-string types."""
        if self._logger:
            self._logger.tool(str(message))
        else:
            print(f"  [TOOL] {message}")

    def log_error(self, message: str):
        """Standard centralized logging for tool errors."""
        self._logger.error(f"[{self._tool_id}] {message}")

    def log_warning(self, message: str):
        """Standard centralized logging for tool warnings."""
        self._logger.warning(f"[{self._tool_id}] {message}")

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
