import { useState, useCallback, useRef, useMemo, useEffect, type DragEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { Connection, Edge, Node, NodeTypes } from 'reactflow';
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  Background,
  useNodesState,
  useEdgesState,
  useReactFlow,
  BackgroundVariant,
} from 'reactflow';
import 'reactflow/dist/style.css';
import './reactflow-overrides.css';
import { apiUrl } from '../../lib/api';
import { defaultEdgeOptions } from './constants';
import { TopBar } from '../../components/layout/TopBar';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ChevronRight, Play, ArrowLeft } from 'lucide-react';
import {
  TOOL_REGISTRY_FALLBACK,
  type ToolCatalogEntry,
  catalogForLookup,
  computePipelineIoTypes,
  findToolDefinition,
} from './toolCatalog';
import { PipelineNode } from './nodes/PipelineNode';
import { InputNode } from './nodes/InputNode';
import { ToolNode } from './nodes/ToolNode';
import { BridgeNode } from './nodes/BridgeNode';
import { EditorSidebar } from './components/EditorSidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { SubFlowModal } from './components/SubFlowModal';
import { BottomBar } from './components/BottomBar';
import { LogViewer } from './components/LogViewer';

function ZoomControls() {
  const { zoomIn, zoomOut, getViewport } = useReactFlow();
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const interval = setInterval(() => {
      setZoom(Math.round(getViewport().zoom * 100));
    }, 200);
    return () => clearInterval(interval);
  }, [getViewport]);

  return (
    <div
      className="absolute left-8 top-8 z-10 flex h-9 items-center justify-center gap-0 rounded-xl bg-[var(--color-surface-container-lowest)] overflow-hidden transition-all duration-200"
      style={{ border: '1.5px solid rgba(9, 105, 218, 0.15)' }}
    >
      <button
        type="button"
        className="flex h-full w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-slate-400 hover:bg-[var(--color-surface-container)] transition-colors"
        onClick={() => zoomIn()}
      >
        <span className="text-lg font-bold">+</span>
      </button>
      <div className="h-3 w-[1px] bg-slate-100" />
      <button
        type="button"
        className="flex h-full w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-slate-400 hover:bg-[var(--color-surface-container)] transition-colors"
        onClick={() => zoomOut()}
      >
        <span className="text-lg font-bold">-</span>
      </button>
      <div className="h-3 w-[1px] bg-slate-100" />
      <div className="flex w-14 items-center justify-center text-[10px] font-bold text-slate-400">
        {zoom}%
      </div>
    </div>
  );
}

export default function WorkflowEditorPage() {
  return (
    <ReactFlowProvider>
      <WorkflowEditor />
    </ReactFlowProvider>
  );
}

function WorkflowEditor() {
  const { workflowId } = useParams<{ workflowId: string }>();
  const navigate = useNavigate();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChangeOriginal] = useNodesState([]);
  const [edges, setEdges, onEdgesChangeOriginal] = useEdgesState([]);

  const onNodesChange = useCallback((changes: any) => {
    onNodesChangeOriginal(changes);
    const hasPositionChange = changes.some((c: any) => c.type === 'position' || c.type === 'dimensions' || c.type === 'remove');
    if (hasPositionChange) setHasUnsavedChanges(true);
  }, [onNodesChangeOriginal]);

  const onEdgesChange = useCallback((changes: any) => {
    onEdgesChangeOriginal(changes);
    if (changes.some((c: any) => c.type === 'remove')) setHasUnsavedChanges(true);
  }, [onEdgesChangeOriginal]);

  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  const [availableTools, setAvailableTools] = useState<ToolCatalogEntry[]>([]);
  const [workflowName, setWorkflowName] = useState('New Workflow');
  const [workflowDescription, setWorkflowDescription] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({});
  const [, setCreatedAt] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [inputMetadata, setInputMetadata] = useState<Record<string, { mode: 'text' | 'file'; fileName?: string }>>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeSubFlowId, setActiveSubFlowId] = useState<string | null>(null);
  const [subNodes, setSubNodes, onSubNodesChange] = useNodesState([]);
  const [subEdges, setSubEdges, onSubEdgesChange] = useEdgesState([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [isLogMinimized, setIsLogMinimized] = useState(false);
  const [nodeStatus, setNodeStatus] = useState<Record<string, 'pending' | 'running' | 'success' | 'error'>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    (window as any).triggerFileUpload = (nodeId: string) => {
      (window as any).activeFileUploadNodeId = nodeId;
      document.getElementById('node-file-upload')?.click();
    };
    return () => { delete (window as any).triggerFileUpload; };
  }, []);

  const onSelectionChange = useCallback((params: { nodes: Node[] }) => {
    setSelectedNodeId(params.nodes[0]?.id || null);
  }, []);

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

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).slice(2, 11);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      setTimeout(() => { setToasts((prev) => prev.filter((t) => t.id !== id)); }, 300);
    }, 4000);
  }, []);

  const deleteNode = useCallback((id: string) => {
    setNodes((nds) => nds.filter((n) => n.id !== id && n.parentNode !== id));
    setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    setSelectedNodeId(null);
    setHasUnsavedChanges(true);
  }, [setNodes, setEdges]);

  const renameNode = useCallback((id: string, newLabel: string) => {
    setNodes((nds) => nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: newLabel } } : n)));
    setHasUnsavedChanges(true);
  }, [setNodes]);

  const openSubFlowEditor = useCallback((pipelineId: string) => {
    const pipelineNode = nodes.find((n) => n.id === pipelineId);
    if (!pipelineNode) return;
    setActiveSubFlowId(pipelineId);
    
    // Deselect the pipeline node in the main canvas to prevent rogue keyboard deletion!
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
      // If no internal edge targets this tool, it must receive data from the Stage Input
      if (!internalEdges.some(e => e.target === tNode.id)) {
        bridgeEdges.push({
          id: `e-bridge-in-${tNode.id}`,
          source: `bridge-${pipelineId}-input`,
          target: tNode.id,
          style: { stroke: '#94a3b8', strokeWidth: 2, strokeDasharray: '5,5' },
          animated: true
        });
      }
      // If no internal edge originates from this tool, it outputs to Stage Output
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
  }, [nodes, edges, setSubNodes, setSubEdges]);

  const onConnect = useCallback((params: Connection) => {
    setEdges((eds) => addEdge(params, eds));
    setHasUnsavedChanges(true);
  }, [setEdges]);

  const handleSaveWorkflow = useCallback(async () => {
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
    } catch (err) { console.error('Save failed:', err); showToast('Failed to save workflow', 'error'); }
  }, [nodes, edges, workflowId, workflowName, workflowDescription, localInputs, showToast]);

  const handleExecuteRun = useCallback(async () => {
    setIsRunning(true);
    setNodeStatus({});
    setIsLogOpen(true);
    setIsLogMinimized(false);
    try {
      const res = await fetch(apiUrl(`/workflows/${workflowId}/execute`), { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        showToast(errData.detail || 'Failed to start execution', 'error');
        setIsRunning(false);
        return;
      }
      const data = await res.json();
      setActiveRunId(data.run_id);
    } catch (err) { console.error('Execution failed:', err); showToast('Failed to execute workflow', 'error'); setIsRunning(false); }
  }, [workflowId, showToast]);

  useEffect(() => {
    if (!activeRunId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(apiUrl(`/workflows/${workflowId}/runs/${activeRunId}/status`));
        const data = await res.json();
        setNodeStatus(data.node_status || {});
        if (data.status === 'completed' || data.status === 'failed') {
          clearInterval(interval);
          setIsRunning(false);
          showToast(`Workflow execution ${data.status}!`, data.status === 'completed' ? 'success' : 'error');
        }
      } catch (e) { console.error('Poll error', e); }
    }, 2000);
    return () => clearInterval(interval);
  }, [activeRunId, showToast]);

  useEffect(() => {
    Promise.all([
      fetch(apiUrl(`/workflows/${workflowId}`)).then((res) => res.json()),
      fetch(apiUrl('/tools')).then((res) => res.json()).then((apiTools: any[]) => {
        return apiTools.map(t => ({
          id: t.tool_id,
          name: t.tool_id.split('.').pop() || t.tool_id,
          category: t.tool_id.split('.')[1] || 'other',
          iconName: 'zap', // Use default icon if not supplied by API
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
        // Create a dummy node only if the backend returns raw_input_source but no pipeline has input_source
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
  }, [workflowId, setNodes, setEdges]);

  const onDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback((event: DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      const label = event.dataTransfer.getData('application/reactflow-label');
      const extraDataRaw = event.dataTransfer.getData('application/reactflow-extra');
      const extraData = extraDataRaw ? JSON.parse(extraDataRaw) : {};

      if (!type || !reactFlowInstance) return;

      const position = reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const newNodeId = `${type}-${Math.random().toString(36).substr(2, 9)}`;

      const newNode: Node = {
        id: newNodeId,
        type,
        position,
        data: {
          label,
          ...extraData,
          onRename: renameNode,
          onDelete: deleteNode,
          onModeChange: updateInputMode,
          onInputChange: updateLocalInput,
          mode: inputMetadata[newNodeId]?.mode || 'text',
          inputValue: localInputs[newNodeId] || '',
          fileName: inputMetadata[newNodeId]?.fileName,
          input_types: [],
          output_types: type === 'input' ? ['raw_input'] : [],
        },
      };

      setNodes((nds) => nds.concat(newNode));
      setHasUnsavedChanges(true);
    },
    [reactFlowInstance, setNodes, deleteNode, renameNode, inputMetadata, localInputs, updateInputMode, updateLocalInput],
  );

  const rawSelectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedNode = rawSelectedNode ? {
    ...rawSelectedNode,
    data: {
      ...rawSelectedNode.data,
      onRename: renameNode,
      onDelete: deleteNode,
      onModeChange: updateInputMode,
      onInputChange: updateLocalInput,
      mode: inputMetadata[rawSelectedNode.id]?.mode || 'text',
      inputValue: localInputs[rawSelectedNode.id] || '',
      fileName: inputMetadata[rawSelectedNode.id]?.fileName,
    }
  } : undefined;

  const onPropertiesDrop = useCallback((e: DragEvent) => {
      const dragType = e.dataTransfer.getData('application/reactflow');
      if (dragType === 'tool') showToast('Tool sequences are now managed via the Visual Editor.', 'info');
    }, [showToast]);

  const nodeTypes = useMemo(() => ({
    pipeline: PipelineNode,
    tool: ToolNode,
    input: InputNode,
    bridge: BridgeNode,
  }), []);

  const derivedStatus = useMemo(() => {
    if (isRunning) return 'running';
    if (Object.values(nodeStatus).some(s => s === 'error')) return 'error';
    if (Object.values(nodeStatus).some(s => s === 'success')) return 'success';
    return 'ready';
  }, [isRunning, nodeStatus]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white">
      <TopBar
        centerContent={
          <nav className="flex items-center gap-5 text-sm font-semibold">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft size={14} />}
              onClick={() => navigate('/')}
            >
              Back
            </Button>
            
            <div className="flex items-center gap-2 text-slate-400">
              <span className="hover:text-slate-600 cursor-pointer transition-colors" onClick={() => navigate('/')}>Workflows</span>
              <ChevronRight size={14} className="opacity-40" />
              <span className="text-slate-900">{workflowName}</span>
            </div>
            
            {hasUnsavedChanges && (
              <Badge variant="warning" className="border border-amber-100 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                Unsaved Changes
              </Badge>
            )}
          </nav>
        }
        actionsContent={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={handleSaveWorkflow}
            >
              Save Workflow
            </Button>
            
            <Button
              variant="primary"
              leftIcon={!isRunning && <Play size={16} fill="currentColor" />}
              isLoading={isRunning}
              onClick={handleExecuteRun}
            >
              {isRunning ? 'RUNNING...' : 'Execute Run'}
            </Button>
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EditorSidebar
          workflowName={workflowName}
          workflowId={workflowId || ''}
          workflowDescription={workflowDescription}
          updatedAt={updatedAt}
          onDragStart={(e, type, label, extra) => {
            e.dataTransfer.setData('application/reactflow', type);
            e.dataTransfer.setData('application/reactflow-label', label);
            if (extra) e.dataTransfer.setData('application/reactflow-extra', JSON.stringify(extra));
          }}
        />

        <main 
          className="relative min-h-0 min-w-0 flex-1 bg-[#fcfdfe]" 
          ref={reactFlowWrapper}
        >
          <ZoomControls />

          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onSelectionChange={onSelectionChange}
            onNodeDoubleClick={(_e, node) => {
                if (node.type === 'pipeline' && !isRunning) {
                  openSubFlowEditor(node.id);
                }
            }}
            nodeTypes={nodeTypes}
            defaultEdgeOptions={defaultEdgeOptions}
            elementsSelectable={!activeSubFlowId}
            nodesDraggable={!activeSubFlowId}
            nodesConnectable={!activeSubFlowId}
            deleteKeyCode={activeSubFlowId ? null : ['Backspace', 'Delete']}
            fitView
            minZoom={0.2}
          >
            <Background color="#cbd5e1" gap={30} variant={BackgroundVariant.Dots} className="opacity-20" />
          </ReactFlow>
        </main>

        <PropertiesPanel
          selectedNode={selectedNode}
          onDragOver={onDragOver}
          onDrop={onPropertiesDrop}
          onRename={renameNode}
          onDelete={deleteNode}
          onOpenSubFlowEditor={openSubFlowEditor}
          onFetchInput={async (id: string) => {
            try {
              const res = await fetch(apiUrl(`/workflows/${workflowId}/input`));
              const data = await res.json();
              updateLocalInput(id, data.content);
              showToast('Input targets loaded successfully', 'success');
            } catch (err) { showToast('Failed to load targets', 'error'); }
          }}
        />
      </div>

      <ToastStack toasts={toasts} />

      <input
        id="node-file-upload"
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (re) => {
            const nodeId = (window as any).activeFileUploadNodeId;
            if (nodeId) updateLocalInput(nodeId, re.target?.result as string, file.name);
          };
          reader.readAsText(file);
        }}
      />

      <SubFlowModal
        open={!!activeSubFlowId}
        pipelineId={activeSubFlowId || ''}
        pipelineName={nodes.find((n) => n.id === activeSubFlowId)?.data.label || ''}
        availableTools={availableTools}
        nodes={subNodes}
        edges={subEdges}
        setNodes={setSubNodes}
        setEdges={setSubEdges}
        onNodesChange={onSubNodesChange}
        onEdgesChange={onSubEdgesChange}
        onClose={() => setActiveSubFlowId(null)}
        onSave={(newNodes: Node[], newEdges: Edge[]) => {
          const catalog = catalogForLookup(availableTools);
          const realTools = newNodes.filter(n => n.type === 'tool');
          const io = computePipelineIoTypes(realTools.map(n => ({ tool_id: n.data.toolId })), catalog);
          
          setNodes((nds) => [
            ...nds.filter((n) => n.parentNode !== activeSubFlowId), 
            ...realTools.map(n => ({ 
              ...n, 
              hidden: true, 
              parentNode: activeSubFlowId || undefined,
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
        }}
        nodeTypes={nodeTypes as NodeTypes}
      />

      <LogViewer
         workflowId={workflowId || ''}
         runId={activeRunId}
         isOpen={isLogOpen}
         isMinimized={isLogMinimized}
         onToggle={() => setIsLogOpen(prev => !prev)}
         onMinimizeToggle={() => setIsLogMinimized(prev => !prev)}
         pipelines={nodes.filter(n => n.type === 'pipeline').map(n => ({ id: n.id, name: n.data.label }))}
      />

      <BottomBar 
        isLogVisible={isLogOpen}
        onToggleLogs={() => setIsLogOpen(prev => !prev)}
        status={derivedStatus}
        workflowName={workflowName}
      />
    </div>
  );
}
