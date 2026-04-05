from collections import defaultdict
from typing import Any, Dict, List
from core.config import Config
from core.models.packet import DataPacket

class PacketManager:
    """Handles DataPacket transformations (chunking, expansion, merging)."""

    @staticmethod
    def expand(packets: List[DataPacket]) -> List[DataPacket]:
        expanded = []
        for p in packets:
            if not p.is_chunked:
                expanded.append(p)
                continue
            for val in p.value:
                expanded.append(DataPacket(
                    id=p.id,
                    parent=p.parent,
                    types=p.types,
                    value=val,
                    attribute=p.attribute.copy()
                ))
        return expanded

    @staticmethod
    def merge(packets: List[DataPacket]) -> List[DataPacket]:
        if not packets: return []
        
        merged_values = []
        parent_ids = set()
        first = packets[0]
        
        for p in packets:
            if p.parent: parent_ids.add(p.parent.id)
            if p.is_chunked or isinstance(p.value, list):
                merged_values.extend(p.value)
            else:
                merged_values.append(p.value)
        
        attr = first.attribute.copy()
        if len(parent_ids) > 1:
            attr["merged_from"] = sorted(parent_ids)
            
        return [DataPacket(
            parent=first.parent if len(parent_ids) == 1 else None,
            types=first.types,
            is_chunked=True,
            value=merged_values,
            attribute=attr
        )]

    @staticmethod
    def auto_chunk(results: List[DataPacket], config: Config) -> List[DataPacket]:
        grouped_results = defaultdict(list)
        for r in results:
            parent_id = r.parent.id if r.parent else "root"
            grouped_results[parent_id].append(r)

        processed = []
        for group in grouped_results.values():
            if len(group) >= config.min_count_to_be_chunked:
                first = group[0]
                for i in range(0, len(group), config.chunk_size):
                    slice_items = group[i:i + config.chunk_size]
                    processed.append(DataPacket(
                        parent=first.parent,
                        types=first.types,
                        is_chunked=True,
                        value=[item.value for item in slice_items],
                        attribute=first.attribute.copy()
                    ))
            else:
                processed.extend(group)
        return processed
