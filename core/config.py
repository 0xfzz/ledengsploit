from typing import Dict, Iterable, Optional

from core.tool import BasePipelineTool
from core.loader import ToolDiscovery


class Config:
    def __init__(
        self, 
        tools: Iterable[BasePipelineTool] | None = None, 
        min_count_to_be_chunked: int = 100,
        chunk_size: int = 500
    ):
        self.min_count_to_be_chunked = min_count_to_be_chunked
        self.chunk_size = chunk_size
        
        # Use Dynamic Discovery if tools are not manually provided
        if tools is None:
            tools = ToolDiscovery.discover_tools()

        self._tools: Dict[str, BasePipelineTool] = {
            tool.tool_id: tool for tool in tools
        }

    def get_tool(self, tool_id: str) -> Optional[BasePipelineTool]:
        return self._tools.get(tool_id)

    def get_all_tools(self) -> list[BasePipelineTool]:
        return list(self._tools.values())
