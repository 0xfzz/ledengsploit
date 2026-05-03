from collections import defaultdict
from typing import Any, Dict, List
from core.config import Config
from core.models.packet import DataPacket

class PacketManager:
    """Handles DataPacket transformations (chunking, expansion, merging)."""

    @staticmethod
    def expand(packets: List[DataPacket]) -> List[DataPacket]:
        expanded = []
        for packet in packets:
            if not packet.is_chunked:
                expanded.append(packet)
                continue
            
            for item_value in packet.value:
                # Create a single-value packet from a chunk item
                item_packet = DataPacket(
                    id=packet.id,
                    parent_id=packet.parent_id,
                    types=packet.types,
                    value=item_value
                )
                item_packet.attribute.update(packet.attribute)
                expanded.append(item_packet)
        return expanded

    @staticmethod
    def merge(packets: List[DataPacket]) -> List[DataPacket]:
        if not packets: 
            return []
        
        merged_values = []
        parent_ids = set()
        first_packet = packets[0]
        
        for packet in packets:
            if packet.parent_id: 
                parent_ids.add(packet.parent_id)
            
            # Unpack values regardless of chunking state
            if packet.is_chunked:
                merged_values.extend(packet.value)
            else:
                merged_values.append(packet.value)
        
        # Determine parent ID (None if multiple parents)
        parent_id = first_packet.parent_id if len(parent_ids) == 1 else None
        
        merged_packet = DataPacket(
            parent_id=parent_id,
            types=first_packet.types,
            is_chunked=True,
            value=merged_values
        )
        merged_packet.attribute.update(first_packet.attribute)
        
        if len(parent_ids) > 1:
            merged_packet.set_attribute("merged_from", sorted(parent_ids))
            
        return [merged_packet]

    @staticmethod
    def auto_chunk(results: List[DataPacket], config: Config) -> List[DataPacket]:
        # Group by parent to maintain lineage consistency
        grouped_results = defaultdict(list)
        for result in results:
            lineage_key = result.parent_id or "root"
            grouped_results[lineage_key].append(result)

        final_processed = []
        for group in grouped_results.values():
            if len(group) < config.min_count_to_be_chunked:
                final_processed.extend(group)
                continue

            first_in_group = group[0]
            for i in range(0, len(group), config.chunk_size):
                chunk_slice = group[i:i + config.chunk_size]
                chunk_packet = DataPacket(
                    parent_id=first_in_group.parent_id,
                    types=first_in_group.types,
                    is_chunked=True,
                    value=[item.value for item in chunk_slice]
                )
                chunk_packet.attribute.update(first_in_group.attribute)
                final_processed.append(chunk_packet)
                
        return final_processed
