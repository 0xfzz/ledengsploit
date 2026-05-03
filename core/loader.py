import os
import importlib
import inspect
from typing import List
from core.tool import BasePipelineTool
from core.logger import logger

class ToolDiscovery:
    """Handles dynamic discovery and instantiation of pipeline tools."""

    @staticmethod
    def discover_tools(base_directory: str = "tools") -> List[BasePipelineTool]:
        """
        Scans the specified directory for classes inheriting from BasePipelineTool.
        Returns a list of instantiated tool objects.
        """
        tools = []
        # Ensure we use absolute path for walking, but keep relative for imports
        absolute_base_path = os.path.abspath(base_directory)
        root_directory = os.getcwd()

        if not os.path.exists(absolute_base_path):
            logger.warning(f"Tool directory not found: {absolute_base_path}")
            return []

        for root, _, files in os.walk(absolute_base_path):
            for filename in files:
                if filename.endswith(".py") and not filename.startswith("__"):
                    file_path = os.path.join(root, filename)
                    
                    # Convert file path to a python module dot-notation
                    relative_path = os.path.relpath(file_path, root_directory)
                    module_name = relative_path.replace(os.sep, ".").removesuffix(".py")

                    try:
                        module = importlib.import_module(module_name)
                        
                        # Inspect all classes in the module
                        for name, obj in inspect.getmembers(module, inspect.isclass):
                            if issubclass(obj, BasePipelineTool) and obj is not BasePipelineTool:
                                # Instantiate the tool and add to list
                                tools.append(obj())
                                logger.info(f"Discovered and loaded tool: {module_name}.{name}")
                    except Exception as error:
                        logger.error(f"Failed to load tool module {module_name}: {error}")

        return tools
