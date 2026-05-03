import { useState, useCallback } from 'react';
import type { Node, Edge } from 'reactflow';
import { useNodesState, useEdgesState } from 'reactflow';
import { computePipelineIoTypes, catalogForLookup, type ToolCatalogEntry } from '../toolCatalog';

export function useSubFlowLogic(
  nodes: Node[],
  edges: Edge[],
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>,
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>,
  setHasUnsavedChanges: (val: boolean) => void,
  availableTools: ToolCatalogEntry[]
) {
  const [activeSubFlowId, setActiveSubFlowId] = useState<string | null>(null);
  const [subNodes, setSubNodes, onSubNodesChange] = useNodesState([]);
  const [subEdges, setSubEdges, onSubEdgesChange] = useEdgesState([]);

  const openSubFlowEditor = useCallback((pipelineId: string) => {
    const pipelineNode = nodes.find((n) => n.id === pipelineId);
    if (!pipelineNode) return;
    setActiveSubFlowId(pipelineId);
    
    // Deselect the pipeline node in the main canvas
    setNodes(nds => nds.map(n => ({ ...n, selected: false })));

    const inEdges = edges.filter(e => e.target === pipelineId);
    const outEdges = edges.filter(e => e.source === pipelineId);

    const stageInTypes = new Set<string>();
    inEdges.forEach(e => {
      const src = nodes.find(n => n.id === e.source);
      if (src?.data?.output_types) {
        (src.data.output_types as string[] || []).forEach(t => stageInTypes.add(t));
      }
    });

    const stageOutTypes = new Set<string>();
    outEdges.forEach(e => {
      const tgt = nodes.find(n => n.id === e.target);
      if (tgt?.data?.input_types) {
        (tgt.data.input_types as string[] || []).forEach(t => stageOutTypes.add(t));
      }
    });

    const subNds = nodes.filter((n) => n.parentNode === pipelineId).map(n => {
      const { parentNode, ...rest } = n;
      return { 
        ...rest, 
        selected: false,
        hidden: false,
        data: {
          ...rest.data,
          onDelete: (id: string) => {
            setSubNodes(nds => nds.filter(nx => nx.id !== id));
            setSubEdges(eds => eds.filter(e => e.source !== id && e.target !== id));
          }
        }
      };
    });

    if (inEdges.length > 0) {
      subNds.push({
        id: `bridge-${pipelineId}-input`,
        type: 'bridge',
        position: { x: -300, y: 0 },
        selected: false,
        hidden: false,
        data: { label: pipelineNode.data.label, bridgeType: 'input', types: Array.from(stageInTypes) }
      });
    }

    if (outEdges.length > 0) {
      subNds.push({
        id: `bridge-${pipelineId}-output`,
        type: 'bridge',
        position: { x: 800, y: 0 },
        selected: false,
        hidden: false,
        data: { label: pipelineNode.data.label, bridgeType: 'output', types: Array.from(stageOutTypes) }
      });
    }

    setSubNodes(subNds);

    const internalEdges = edges.filter((e) => {
        const source = nodes.find((n) => n.id === e.source);
        const target = nodes.find((n) => n.id === e.target);
        return source?.parentNode === pipelineId && target?.parentNode === pipelineId;
    });

    const bridgeEdges: Edge[] = [];
    const toolNodes = subNds.filter(n => n.type === 'tool');
    
    toolNodes.forEach(tNode => {
      if (!internalEdges.some(e => e.target === tNode.id)) {
        bridgeEdges.push({
          id: `e-bridge-in-${tNode.id}`,
          source: `bridge-${pipelineId}-input`,
          target: tNode.id,
          style: { stroke: '#94a3b8', strokeWidth: 2, strokeDasharray: '5,5' },
          animated: true
        });
      }
      if (!internalEdges.some(e => e.source === tNode.id)) {
        bridgeEdges.push({
          id: `e-bridge-out-${tNode.id}`,
          source: tNode.id,
          target: `bridge-${pipelineId}-output`,
          style: { stroke: '#94a3b8', strokeWidth: 2, strokeDasharray: '5,5' },
          animated: true
        });
      }
    });

    setSubEdges([...internalEdges, ...bridgeEdges]);
  }, [nodes, edges, setNodes, setSubNodes, setSubEdges]);

  const handleSubFlowSave = useCallback((newNodes: Node[], newEdges: Edge[]) => {
    if (!activeSubFlowId) return;
    
    const catalog = catalogForLookup(availableTools);
    const realTools = newNodes.filter(n => n.type === 'tool');
    const io = computePipelineIoTypes(realTools.map(n => ({ tool_id: n.data.toolId })), catalog);
    
    setNodes((nds) => [
      ...nds.filter((n) => n.parentNode !== activeSubFlowId), 
      ...realTools.map(n => ({ 
        ...n, 
        hidden: true, 
        parentNode: activeSubFlowId,
        position: { x: n.position.x, y: n.position.y } 
      }))
    ]);
    
    setNodes((prev) => prev.map(n => 
      n.id === activeSubFlowId 
        ? { ...n, data: { ...n.data, input_types: io.input_types, output_types: io.output_types } } 
        : n
    ));
    
    const internalEdges = newEdges.filter(e => !e.source.startsWith('bridge-') && !e.target.startsWith('bridge-'));
    
    setEdges((eds) => [
      ...eds.filter((e) => {
        const s = nodes.find((n) => n.id === e.source);
        const t = nodes.find((n) => n.id === e.target);
        return s?.parentNode !== activeSubFlowId || t?.parentNode !== activeSubFlowId;
      }),
      ...internalEdges,
    ]);
    setActiveSubFlowId(null);
    setHasUnsavedChanges(true);
  }, [activeSubFlowId, availableTools, nodes, setNodes, setEdges, setHasUnsavedChanges]);

  return {
    activeSubFlowId,
    setActiveSubFlowId,
    subNodes,
    subEdges,
    setSubNodes,
    setSubEdges,
    onSubNodesChange,
    onSubEdgesChange,
    openSubFlowEditor,
    handleSubFlowSave
  };
}
