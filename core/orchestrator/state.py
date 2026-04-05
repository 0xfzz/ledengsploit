from typing import Any, List
from core.models.packet import DataPacket

class ReactiveState:
    """Manages the reactive execution state and dependency tracking."""
    
    def __init__(self, entities: List[Any], edges: List[List[str]]):
        self.entities_map = {e.id: e for e in entities}
        self.in_degree = {e.id: 0 for e in entities}
        for _, dst in edges:
            if dst in self.in_degree:
                self.in_degree[dst] += 1
        
        self.pending_inputs = {e.id: [] for e in entities}
        self.received_counts = {e.id: 0 for e in entities}

    def is_ready(self, entity_id: str, results: List[DataPacket], force_join: bool = False) -> bool:
        self.pending_inputs[entity_id].extend(results)
        self.received_counts[entity_id] += 1
        
        # Determine if we should wait for all predecessors
        if force_join:
            return self.received_counts[entity_id] == self.in_degree[entity_id]
        
        # Default behavior: pass-through if only one predecessor
        return self.in_degree[entity_id] <= 1 or self.received_counts[entity_id] == self.in_degree[entity_id]

    def get_and_clear_inputs(self, entity_id: str) -> List[DataPacket]:
        inputs = self.pending_inputs[entity_id]
        self.pending_inputs[entity_id] = []
        return inputs
