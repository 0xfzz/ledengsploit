import uuid
from core.models.packet import DataPacket
from core.tool import BasePipelineTool
from core.orchestrator.runner import NodeTaskRunner
from core.config import Config
from core.storage import ResultStorage
from core.models.schema import PipelineNodeSchema
from typing import List, Dict, Any
import asyncio

# Mock some storage
class MockStorage(ResultStorage):
    def __init__(self):
        self.results = {}
    def append_results(self, sid, res):
        self.results[sid] = res
    def write_metadata(self, m): pass
    def update_metadata(self, **k): pass
    def flush(self): pass

# 1. Test Strict Validation
def test_strict_validation():
    print("Testing Strict Validation...")
    
    # Valid packet
    try:
        p = DataPacket(types=["domain"], value={"domain": "test.com"})
        print(" [OK] Valid packet accepted")
    except ValueError as e:
        print(f" [FAIL] Valid packet rejected: {e}")

    # Invalid packet (key 'ip' not in types)
    try:
        p = DataPacket(types=["domain"], value={"ip": "1.2.3.4"})
        print(" [FAIL] Invalid packet accepted (missing validation)")
    except ValueError as e:
        print(f" [OK] Invalid packet caught: {e}")

# 2. Test Orchestrator Stamping
async def test_stamping():
    print("\nTesting Orchestrator Stamping...")
    
    class TestTool(BasePipelineTool):
        def __init__(self):
            super().__init__("test", "test", output_types=["subdomain"])
        def run(self):
            # No ID passing necessary!
            domains = self.get_inputs(type="domain")
            for d in domains:
                self.add_result({"subdomain": f"sub.{d}"})

    config = Config(tools=[TestTool()])
    storage = MockStorage()
    
    # Input packet with a specific ID
    parent_id = "parent-uuid-001"
    input_p = DataPacket(id=parent_id, types=["domain"], value={"domain": "target.com"})
    
    node = PipelineNodeSchema(id="n1", tool="test", position={"x":0,"y":0})
    
    # Run node
    results = await NodeTaskRunner.run_node(node, "run-1", [input_p], "sid-1", storage, config)
    
    if len(results) == 1 and results[0].parent_id == parent_id:
        print(f" [OK] Result stamped with parent_id: {results[0].parent_id}")
    else:
        print(f" [FAIL] Stamping failed. Results: {results}")

if __name__ == "__main__":
    test_strict_validation()
    asyncio.run(test_stamping())
