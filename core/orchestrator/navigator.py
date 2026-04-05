from collections import deque
from typing import Any, Dict, List

class GraphNavigator:
    """Utility for graph navigation (Topological sorting, entry/terminal detection)."""
    
    @staticmethod
    def find_entry_points(items: List[Any], edges: List[List[str]]) -> List[str]:
        all_ids = {item.id for item in items}
        dst_ids = {dst for src, dst in edges}
        return list(all_ids - dst_ids)

    @staticmethod
    def find_terminal_points(items: List[Any], edges: List[List[str]]) -> List[str]:
        all_ids = {item.id for item in items}
        src_ids = {src for src, dst in edges}
        return list(all_ids - src_ids)

    @staticmethod
    def compute_phase_map(items: List[Any], edges: List[List[str]]) -> Dict[str, int]:
        all_ids = {item.id for item in items}
        in_degree = {id: 0 for id in all_ids}
        adjacency = {id: [] for id in all_ids}

        for src, dst in edges:
            if src in all_ids and dst in all_ids:
                adjacency[src].append(dst)
                in_degree[dst] += 1

        queue = deque([id for id, deg in in_degree.items() if deg == 0])
        phase_map = {id: 1 for id in queue}

        while queue:
            current = queue.popleft()
            current_phase = phase_map.get(current, 1)
            for neighbor in adjacency[current]:
                phase_map[neighbor] = max(phase_map.get(neighbor, 1), current_phase + 1)
                in_degree[neighbor] -= 1
                if in_degree[neighbor] == 0:
                    queue.append(neighbor)
        return phase_map
