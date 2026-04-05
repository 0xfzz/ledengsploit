from typing import Dict, Iterable, Optional

from core.tool import BasePipelineTool
from tools.preprocess.target_loader.target_loader import TargetLoader
from tools.postprocess.formatter.formatter import JSONFormatter
from tools.exploit.nuclei.nuclei import Nuclei
from tools.recon.subfinder.subfinder import Subfinder
from tools.utils.httpx.httpx import Httpx


class Config:
    def __init__(
        self, 
        tools: Iterable[BasePipelineTool] | None = None, 
        min_count_to_be_chunked: int = 100,
        chunk_size: int = 500
    ):
        self.min_count_to_be_chunked = min_count_to_be_chunked
        self.chunk_size = chunk_size
        self._tools: Dict[str, BasePipelineTool] = {
            t.tool_id: t for t in (tools or [TargetLoader(), Subfinder(), Httpx(), Nuclei(), JSONFormatter()])
        }

    def get_tool(self, tool_id: str) -> Optional[BasePipelineTool]:
        return self._tools.get(tool_id)

    def get_all_tools(self) -> list[BasePipelineTool]:
        return list(self._tools.values())
