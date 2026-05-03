from collections import deque
from typing import Any, Dict, List

class GraphNavigator:
    """Utility for graph navigation (Topological sorting, entry/terminal detection)."""
    
    @staticmethod
    def find_entry_points(items: List[Any], edges: List[List[str]]) -> List[str]:
        all_ids = {item.id for item in items}
        destination_ids = {destination for source, destination in edges}
        return list(all_ids - destination_ids)

    @staticmethod
    def find_terminal_points(items: List[Any], edges: List[List[str]]) -> List[str]:
        all_ids = {item.id for item in items}
        source_ids = {source for source, destination in edges}
        return list(all_ids - source_ids)

    @staticmethod
    def compute_phase_map(items: List[Any], edges: List[List[str]]) -> Dict[str, int]:
        all_ids = {item.id for item in items}
        in_degree = {node_id: 0 for node_id in all_ids}
        adjacency = {node_id: [] for node_id in all_ids}

        for source, destination in edges:
            if source in all_ids and destination in all_ids:
                adjacency[source].append(destination)
                in_degree[destination] += 1

        queue = deque([node_id for node_id, degree in in_degree.items() if degree == 0])
        phase_map = {node_id: 1 for node_id in queue}

        while queue:
            current = queue.popleft()
            current_phase = phase_map.get(current, 1)
            for neighbor in adjacency[current]:
                phase_map[neighbor] = max(phase_map.get(neighbor, 1), current_phase + 1)
                in_degree[neighbor] -= 1
                if in_degree[neighbor] == 0:
                    queue.append(neighbor)
        return phase_map
