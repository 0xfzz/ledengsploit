from typing import Dict, Iterable, Optional

from core.tool import BasePipelineTool
from tools.exploit.nuclei.nuclei import Nuclei
from tools.recon.subfinder.subfinder import Subfinder
from tools.utils.httpx.httpx import Httpx


class Config:
    def __init__(self, tools: Iterable[BasePipelineTool] | None = None):
        self._tools: Dict[str, BasePipelineTool] = {
            t.tool_id: t for t in (tools or [Subfinder(), Httpx(), Nuclei()])
        }

    def get_tool(self, tool_id: str) -> Optional[BasePipelineTool]:
        return self._tools.get(tool_id)

    def get_all_tools(self) -> list[BasePipelineTool]:
        return list(self._tools.values())
