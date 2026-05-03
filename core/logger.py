import sys
import time
from typing import Any, Dict, Optional

class ExecutionLogger:
    """Structured logger for real-time pipeline feedback and persistence."""
    
    # ANSI Color codes
    BLUE = "\033[94m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    RED = "\033[91m"
    BOLD = "\033[1m"
    END = "\033[0m"

    def __init__(self, storage: Any = None, run_id: Optional[str] = None, 
                 pipeline_id: Optional[str] = None, tool_id: Optional[str] = None):
        self.storage = storage
        self.run_id = run_id
        self.pipeline_id = pipeline_id
        self.tool_id = tool_id

    def _get_stamp(self) -> str:
        parts = []
        if self.run_id: parts.append(self.run_id)
        if self.pipeline_id: parts.append(self.pipeline_id)
        if self.tool_id: parts.append(self.tool_id)
        return "".join([f"[{part}]" for part in parts])

    def _record(self, level: str, message: str):
        if self.storage:
            entry = {
                "timestamp": time.time(),
                "level": level,
                "context": {
                    "run_id": self.run_id,
                    "pipeline_id": self.pipeline_id,
                    "tool_id": self.tool_id
                },
                "message": message
            }
            self.storage.append_log(entry)

    def info(self, message: str) -> None:
        print(f"{self.BLUE}[*]{self.END} {self.BOLD}{self._get_stamp()}{self.END} {message}")
        self._record("INFO", message)

    def tool(self, message: str) -> None:
        print(f"  {self.YELLOW}[>]{self.END} {self.BOLD}{self._get_stamp()}{self.END}: {message}")
        self._record("TOOL", message)

    def error(self, message: str) -> None:
        print(f"{self.RED}[!] {self._get_stamp()} Error:{self.END} {message}", file=sys.stderr)
        self._record("ERROR", message)

    def warning(self, message: str) -> None:
        print(f"{self.YELLOW}[!] {self._get_stamp()} Warning:{self.END} {message}")
        self._record("WARNING", message)

    def success(self, message: str) -> None:
        print(f"{self.GREEN}[+]{self.END} {self.BOLD}{self._get_stamp()}{self.END} {message}")
        self._record("SUCCESS", message)

    def debug(self, message: str) -> None:
        print(f"  [DEBUG] {self._get_stamp()} {message}")
        self._record("DEBUG", message)

# Default global logger (no storage)
logger = ExecutionLogger()
