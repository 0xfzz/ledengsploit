import { useState, useCallback, useMemo, useEffect } from 'react';
import { useNodesState, useEdgesState, type Node, addEdge, type Connection, type Edge } from 'reactflow';
import { apiUrl } from '../../../lib/api';
import { catalogForLookup, computePipelineIoTypes, findToolDefinition, type ToolCatalogEntry, TOOL_REGISTRY_FALLBACK } from '../toolCatalog';

export function useWorkflowState(
  workflowId: string | undefined,
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
) {
  const [nodes, setNodes, onNodesChangeOriginal] = useNodesState([]);
  const [edges, setEdges, onEdgesChangeOriginal] = useEdgesState([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [availableTools, setAvailableTools] = useState<ToolCatalogEntry[]>([]);
  
  const [workflowName, setWorkflowName] = useState('New Workflow');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const [createdAt, setCreatedAt] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({});
  const [inputMetadata, setInputMetadata] = useState<Record<string, { mode: 'text' | 'file'; fileName?: string }>>({});

  const storageKey = useMemo(() => `wf_input_${workflowId}`, [workflowId]);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try { setLocalInputs(JSON.parse(saved)); } catch (e) { console.error('Failed to parse local inputs', e); }
    }
  }, [storageKey]);

  const updateLocalInput = useCallback((id: string, value: string, fileName?: string) => {
    setLocalInputs((prev) => {
      const next = { ...prev, [id]: value };
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
    if (fileName) setInputMetadata((prev) => ({ ...prev, [id]: { ...prev[id], fileName } }));
  }, [storageKey]);

  const updateInputMode = useCallback((id: string, mode: 'text' | 'file') => {
    setInputMetadata((prev) => ({ ...prev, [id]: { ...prev[id], mode } }));
  }, []);

  const onNodesChange = useCallback((changes: any) => {
    onNodesChangeOriginal(changes);
    const hasPositionChange = changes.some((c: any) => c.type === 'position' || c.type === 'dimensions' || c.type === 'remove');
    if (hasPositionChange) setHasUnsavedChanges(true);
  }, [onNodesChangeOriginal]);

  const onEdgesChange = useCallback((changes: any) => {
    onEdgesChangeOriginal(changes);
    if (changes.some((c: any) => c.type === 'remove')) setHasUnsavedChanges(true);
  }, [onEdgesChangeOriginal]);

  const onConnect = useCallback((params: Connection) => {
    setEdges((eds) => addEdge(params, eds));
    setHasUnsavedChanges(true);
  }, [setEdges]);

  const deleteNode = useCallback((id: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== id && n.parentNode !== id));
    setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    setSelectedNodeId((prev) => prev === id ? null : prev);
    setHasUnsavedChanges(true);
  }, [setNodes, setEdges, setSelectedNodeId]);

  const renameNode = useCallback((id: string, newLabel: string) => {
    setNodes((nds) => nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: newLabel } } : n)));
    setHasUnsavedChanges(true);
  }, [setNodes]);

  // Load Initial Data
  useEffect(() => {
      if (!workflowId) return;
      Promise.all([
        fetch(apiUrl(`/workflows/${workflowId}`)).then((res) => res.json()),
        fetch(apiUrl('/tools')).then((res) => res.json()).then((apiTools: any[]) => {
          return apiTools.map(t => ({
            id: t.tool_id,
            name: t.tool_id.split('.').pop() || t.tool_id,
            category: t.tool_id.split('.')[1] || 'other',
            iconName: 'zap', 
            input_types: t.input_types || [],
            output_types: t.output_types || []
          }));
        }).catch((e) => {
          console.warn('API /tools failed, using fallback', e);
          return TOOL_REGISTRY_FALLBACK;
        })
      ]).then(([workflowData, toolsData]: [any, ToolCatalogEntry[]]) => {
          setAvailableTools(toolsData);
          const catalog = catalogForLookup(toolsData);
  
          setWorkflowName(workflowData.name);
          setWorkflowDescription(workflowData.description || '');
          if (workflowData.created_at) setCreatedAt(workflowData.created_at);
          if (workflowData.updated_at) setUpdatedAt(workflowData.updated_at);
  
          const newNodes: Node[] = [];
          const newEdges: Edge[] = [];
  
          workflowData.pipelines.forEach((p: any) => {
            const io = computePipelineIoTypes(p.nodes.map((n: any) => ({ tool_id: n.tool })), catalog);
            
            newNodes.push({
              id: p.id,
              type: p.type === 'input_source' ? 'input' : 'pipeline',
              position: { x: p.x || 0, y: p.y || 0 },
              data: { 
                label: p.name, 
                type: p.type, 
                tools: p.nodes,
                input_types: io.input_types,
                output_types: (p.type === 'input_source' && io.output_types.length === 0) 
                  ? ['raw_input'] 
                  : io.output_types
              },
            });
            p.nodes.forEach((n: any) => {
              const toolMeta = findToolDefinition(catalog, n.tool);
              newNodes.push({
                id: n.id,
                type: 'tool',
                parentNode: p.id,
                position: { x: n.x || 0, y: n.y || 0 },
                data: { 
                  label: toolMeta?.name || n.tool, 
                  toolId: n.tool,
                  icon: toolMeta?.iconName || 'box',
                  input_types: toolMeta?.input_types || [],
                  output_types: toolMeta?.output_types || [],
                  onDelete: deleteNode
                },
                extent: 'parent',
                hidden: true,
              });
            });
            p.edges.forEach((e: string[]) => {
              newEdges.push({ id: `e-${e[0]}-${e[1]}`, source: e[0], target: e[1] });
            });
          });
          
          if (workflowData.raw_input_source && !workflowData.pipelines.some((p: any) => p.type === 'input_source')) {
            newNodes.push({
              id: 'input_node',
              type: 'input',
              position: { x: -300, y: 100 },
              data: { label: 'Input Source', output_types: ['raw_input'] },
            });
          }
  
          workflowData.edges.forEach((e: string[]) => {
            newEdges.push({ id: `e-${e[0]}-${e[1]}`, source: e[0], target: e[1] });
          });
  
          setNodes(newNodes);
          setEdges(newEdges);
        });
    }, [workflowId, setNodes, setEdges, deleteNode]);

  const handleSaveWorkflow = useCallback(async () => {
    if (!workflowId) return;
    const pipelineNodes = nodes.filter((n) => n.type === 'pipeline' || n.type === 'input');
    const combinedPipelines = pipelineNodes.map((p) => ({
      ...p.data,
      id: p.id,
      name: p.data.label,
      label: p.data.label,
      nodes: nodes.filter((n) => n.parentNode === p.id).map((n) => ({
        id: n.id,
        tool: n.data.toolId,
        x: n.position.x,
        y: n.position.y,
      })),
      edges: edges.filter((e) => {
          const s = nodes.find((n) => n.id === e.source);
          const t = nodes.find((n) => n.id === e.target);
          return s?.parentNode === p.id && t?.parentNode === p.id;
      }).map((e) => [e.source, e.target]),
      x: p.position.x,
      y: p.position.y,
    }));

    const inputNode = nodes.find((n) => n.type === 'input');
    const workflowEdges = edges.filter((e) => {
        const s = nodes.find((n) => n.id === e.source);
        const t = nodes.find((n) => n.id === e.target);
        return !s?.parentNode && !t?.parentNode;
    });

    const workflowData = {
      id: workflowId,
      name: workflowName,
      description: workflowDescription,
      pipelines: combinedPipelines,
      edges: workflowEdges.map((e) => [e.source, e.target]),
    };

    const formData = new FormData();
    formData.append('workflow', JSON.stringify(workflowData));
    if (inputNode && localInputs[inputNode.id]) {
      formData.append('input_content', localInputs[inputNode.id]);
    }

    try {
      const res = await fetch(apiUrl(`/workflows/${workflowId}`), {
        method: 'PUT',
        body: formData,
      });
      if (res.ok) {
        const savedWf = await res.json();
        if (savedWf.updated_at) setUpdatedAt(savedWf.updated_at);
        showToast('Workflow saved successfully!', 'success');
        setHasUnsavedChanges(false);
      }
    } catch (err) { 
        console.error('Save failed:', err); 
        showToast('Failed to save workflow', 'error'); 
    }
  }, [nodes, edges, workflowId, workflowName, workflowDescription, localInputs, showToast]);

  return {
    nodes, setNodes, onNodesChange,
    edges, setEdges, onEdgesChange,
    onConnect,
    hasUnsavedChanges, setHasUnsavedChanges,
    workflowName, workflowDescription, updatedAt, createdAt,
    selectedNodeId, setSelectedNodeId,
    localInputs, updateLocalInput,
    inputMetadata, updateInputMode,
    deleteNode, renameNode,
    availableTools,
    handleSaveWorkflow
  };
}
