import asyncio
from core.models.packet import DataPacket
from core.tool import BasePipelineTool
from core.orchestrator.runner import NodeTaskRunner
from core.config import Config
from core.storage import ResultStorage
from core.models.schema import PipelineNodeSchema

# --- Mock Storage Implementation ---

class MockStorage(ResultStorage):
    def __init__(self):
        self.results = {}
        self.log_file = "mock_log.txt" # Not actually used but needs to exist
        
    def append_results(self, storage_id: str, results: list):
        self.results[storage_id] = results
        
    def append_log(self, entry: dict):
        pass # Silence logs during test
        
    def write_metadata(self, metadata): pass
    def update_metadata(self, **kwargs): pass
    def flush(self): pass

# --- Test Tools ---

class TestTool(BasePipelineTool):
    def __init__(self):
        super().__init__("test", "test", output_types=["subdomain"])
        
    def run(self):
        domains = self.get_inputs(type="domain")
        for domain in domains:
            self.add_result({"subdomain": f"sub.{domain}"})

# --- Test Cases ---

def test_strict_validation_success():
    """Verify that a valid packet is accepted."""
    print("Testing Strict Validation Success...")
    packet = DataPacket(types=[]).add_data("domain", "test.com")
    assert "domain" in packet.types
    print(" [OK] Valid packet accepted")

def test_strict_validation_failure():
    """Verify that a key mismatch triggers a ValueError."""
    print("Testing Strict Validation Failure...")
    try:
        DataPacket(types=["domain"], value={"ip": "1.2.3.4"})
        print(" [FAIL] Invalid packet accepted")
        assert False, "Should have raised ValueError"
    except ValueError:
        print(" [OK] Invalid packet caught")

async def test_orchestrator_stamping():
    """Verify that results are correctly stamped with parent lineage."""
    print("\nTesting Orchestrator Stamping...")
    
    config = Config(tools=[TestTool()])
    storage = MockStorage()
    
    # Input packet with a specific ID
    parent_id = "parent-uuid-001"
    input_packet = DataPacket(id=parent_id, types=[]).add_data("domain", "target.com")
    
    node = PipelineNodeSchema(id="node_1", tool="test", position={"x": 0, "y": 0})
    
    # Run node via Task Runner
    results = await NodeTaskRunner.run_node(
        node, "run_1", [input_packet], "storage_1", storage, config, pipeline_id="pipe_1"
    )
    
    assert len(results) == 1
    assert results[0].parent_id == parent_id
    print(f" [OK] Result stamped with parent_id: {results[0].parent_id}")

# --- Entry Point ---

if __name__ == "__main__":
    test_strict_validation_success()
    test_strict_validation_failure()
    asyncio.run(test_orchestrator_stamping())
