import threading
from typing import Dict

class ExecutionMonitor:
    """Thread-safe monitor for real-time execution statistics."""
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super(ExecutionMonitor, cls).__new__(cls)
                cls._instance._init_state()
            return cls._instance

    def _init_state(self):
        self.active_tasks = {}  # {node_id: thread_count}
        self.global_queue_depth = 0
        self.state_lock = threading.Lock()

    def update_tasks(self, node_id: str, delta: int):
        with self.state_lock:
            current = self.active_tasks.get(node_id, 0)
            self.active_tasks[node_id] = max(0, current + delta)

    def set_queue_depth(self, depth: int):
        with self.state_lock:
            self.global_queue_depth = depth

    def get_snapshot(self) -> Dict:
        with self.state_lock:
            return {
                "active_tasks": self.active_tasks.copy(),
                "global_queue_depth": self.global_queue_depth
            }

    def reset(self):
        with self.state_lock:
            self._init_state()

# Global monitor instance
monitor = ExecutionMonitor()
