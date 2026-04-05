import sys
from typing import Any

class ExecutionLogger:
    """Centralized logger for structured terminal feedback during pipeline execution."""
    
    # ANSI Color codes for terminal formatting
    BLUE = "\033[94m"
    GREEN = "\033[92m"
    YELLOW = "\033[93m"
    RED = "\033[91m"
    BOLD = "\033[1m"
    END = "\033[0m"

    @classmethod
    def info(cls, message: str) -> None:
        """General information logs."""
        print(f"{cls.BLUE}[*]{cls.END} {message}")

    @classmethod
    def tool(cls, node_id: str, message: str) -> None:
        """Tool processing logs."""
        print(f"  {cls.YELLOW}[>]{cls.END} {cls.BOLD}{node_id}{cls.END}: {message}")

    @classmethod
    def error(cls, message: str) -> None:
        """Error logs."""
        print(f"{cls.RED}[!] Error:{cls.END} {message}", file=sys.stderr)

    @classmethod
    def warning(cls, message: str) -> None:
        """Warning logs."""
        print(f"{cls.YELLOW}[!] Warning:{cls.END} {message}")

    @classmethod
    def success(cls, message: str) -> None:
        """Success/Completion logs."""
        print(f"{cls.GREEN}[+]{cls.END} {message}")

    @classmethod
    def debug(cls, message: str) -> None:
        """Debug logs (if needed)."""
        # Could be toggled via config in future
        print(f"  [DEBUG] {message}")

# Singleton instance
logger = ExecutionLogger
