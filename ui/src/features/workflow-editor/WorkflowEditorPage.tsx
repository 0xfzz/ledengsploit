import { useState, useCallback, useRef, useMemo, useEffect, type DragEvent } from 'react';
import { useParams } from 'react-router-dom';
import type { Connection, Edge, Node } from 'reactflow';
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
} from 'reactflow';
import 'reactflow/dist/style.css';
import './reactflow-overrides.css';
import { apiUrl } from '../../lib/api';
import { defaultEdgeOptions } from './constants';
import {
  catalogForLookup,
  computePipelineIoTypes,
  mergeToolIoFromCatalog,
  TOOL_REGISTRY_FALLBACK,
  type ToolCatalogEntry,
} from './toolCatalog';
import { PipelineNode } from './nodes/PipelineNode';
import { InputNode } from './nodes/InputNode';
import { ToolNode } from './nodes/ToolNode';
import { BridgeNode } from './nodes/BridgeNode';
import { EditorTopBar } from './components/EditorTopBar';
import { EditorSidebar } from './components/EditorSidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { SubFlowModal } from './components/SubFlowModal';
import { LogViewer } from './components/LogViewer';


export default function WorkflowEditorPage() {
  const { workflowId } = useParams();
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
  const [reactFlowInstance, setReactFlowInstance] = useState<{
    screenToFlowPosition: (p: { x: number; y: number }) => { x: number; y: number };
    getNodes: () => Node[];
  } | null>(null);
  const [availableTools, setAvailableTools] = useState<ToolCatalogEntry[]>([]);
  const [workflowName, setWorkflowName] = useState('New Workflow');
  const [isRunning, setIsRunning] = useState(false);
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({});
  const [createdAt, setCreatedAt] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [inputMetadata, setInputMetadata] = useState<
    Record<string, { mode: 'text' | 'file'; fileName?: string }>
  >({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeSubFlowId, setActiveSubFlowId] = useState<string | null>(null);
  const [subNodes, setSubNodes, onSubNodesChange] = useNodesState([]);
  const [subEdges, setSubEdges, onSubEdgesChange] = useEdgesState([]);

  // Execution & Logging State
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [isLogVisible, setIsLogVisible] = useState(false);
  const [nodeStatus, setNodeStatus] = useState<Record<string, 'pending' | 'running' | 'success' | 'error'>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    (window as unknown as { triggerFileUpload?: (nodeId: string) => void }).triggerFileUpload = (
      nodeId: string,
    ) => {
      (window as unknown as { activeFileUploadNodeId?: string }).activeFileUploadNodeId = nodeId;
      document.getElementById('node-file-upload')?.click();
    };
    return () => {
      delete (window as unknown as { triggerFileUpload?: unknown }).triggerFileUpload;
    };
  }, []);

  const onSelectionChange = useCallback((params: { nodes: Node[] }) => {
    setSelectedNodeId(params.nodes[0]?.id || null);
  }, []);

  const storageKey = useMemo(() => `wf_input_${workflowId}`, [workflowId]);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        setLocalInputs(JSON.parse(saved) as Record<string, string>);
      } catch (e) {
        console.error('Failed to parse local inputs', e);
      }
    }
  }, [storageKey]);

  const updateLocalInput = useCallback(
    (id: string, value: string, fileName?: string) => {
      setLocalInputs((prev) => {
        const next = { ...prev, [id]: value };
        localStorage.setItem(storageKey, JSON.stringify(next));
        return next;
      });
      if (fileName) {
        setInputMetadata((prev) => ({ ...prev, [id]: { ...prev[id], fileName } }));
      }
    },
    [storageKey],
  );

  const updateInputMode = useCallback((id: string, mode: 'text' | 'file') => {
    setInputMetadata((prev) => ({ ...prev, [id]: { ...prev[id], mode } }));
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).slice(2, 11);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 300);
    }, 4000);
  }, []);

  const deleteNode = useCallback(
    (id: string) => {
      setNodes((nds) => {
        const nodeToDelete = nds.find((n) => n.id === id);
        if (!nodeToDelete) return nds;

        if (nodeToDelete.type === 'pipeline') {
          const children = nds.filter((n) => n.parentNode === id);
          const childIds = children.map((c) => c.id);
          const allToDelete = [id, ...childIds];
          return nds.filter((n) => !allToDelete.includes(n.id));
        }
        return nds.filter((n) => n.id !== id);
      });
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setHasUnsavedChanges(true);
    },
    [setNodes, setEdges],
  );

  const renameNode = useCallback(
    (id: string, newLabel: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: newLabel } } : n)),
      );
      setHasUnsavedChanges(true);
    },
    [setNodes],
  );

  const updatePipelineType = useCallback(
    (id: string, type: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, type } } : n)),
      );
      setHasUnsavedChanges(true);
    },
    [setNodes],
  );

  const updateNodeId = useCallback(
    (oldId: string, newId: string) => {
      if (!newId || newId === oldId) return;
      setNodes((nds) =>
        nds.map((n) => (n.id === oldId ? { ...n, id: newId } : n)),
      );
      setEdges((eds) =>
        eds.map((e) => {
          const next = { ...e };
          if (e.source === oldId) next.source = newId;
          if (e.target === oldId) next.target = newId;
          return next;
        }),
      );
      setHasUnsavedChanges(true);
      // Update selected node ID if needed
      if (selectedNodeId === oldId) setSelectedNodeId(newId);
    },
    [setNodes, setEdges, selectedNodeId],
  );

  const nodeTypes = useMemo(
    () => ({
      pipeline: PipelineNode,
      tool: ToolNode,
      input: InputNode,
      bridge: BridgeNode,
    }),
    [],
  );

  const localInputsSerialized = JSON.stringify(localInputs);
  const inputMetadataSerialized = JSON.stringify(inputMetadata);

  useEffect(() => {
    const catalog = catalogForLookup(availableTools);

    setNodes((currentNodes) => {
      let changedNodes = false;
      const updatedNodes = currentNodes.map((n) => {
        if (n.type !== 'pipeline' && n.type !== 'input') return n;

        const currentLocalInput = localInputs[n.id] || '';

        if (n.type === 'pipeline') {
          const internalTools = (n.data.tools as { tool_id?: string }[] | undefined) || [];
          const { input_types: inTypes, output_types: outTypes } = computePipelineIoTypes(
            internalTools,
            catalog,
          );

          const isInputChanged = n.data.inputValue !== currentLocalInput;
          const isTypesChanged =
            JSON.stringify(n.data.input_types) !== JSON.stringify(inTypes) ||
            JSON.stringify(n.data.output_types) !== JSON.stringify(outTypes);

          if (isInputChanged || isTypesChanged) {
            changedNodes = true;
            return {
              ...n,
              data: {
                ...n.data,
                input_types: inTypes,
                output_types: outTypes,
                inputValue: currentLocalInput,
              },
            };
          }
        } else if (n.type === 'input') {
          const metadata = inputMetadata[n.id] || { mode: 'text' as const };
          if (
            n.data.inputValue !== currentLocalInput ||
            n.data.mode !== metadata.mode ||
            n.data.fileName !== metadata.fileName
          ) {
            changedNodes = true;
            return {
              ...n,
              data: {
                ...n.data,
                inputValue: currentLocalInput,
                mode: metadata.mode,
                fileName: metadata.fileName,
                onModeChange: (...args: [string, "text" | "file"]) => { 
                  updateInputMode(...args); 
                  setHasUnsavedChanges(true); 
                },
                onInputChange: (...args: [string, string, string?]) => { 
                  updateLocalInput(...args); 
                  setHasUnsavedChanges(true); 
                },
              },
            };
          }
        }
        return n;
      });

      if (changedNodes) return updatedNodes;
      return currentNodes;
    });

    setEdges((currentEdges) => {
      let changedEdges = false;
      const nextEdges = currentEdges.filter((e) => {
        const sourceNode = nodes.find((n) => n.id === e.source);
        const targetNode = nodes.find((n) => n.id === e.target);

        if (sourceNode?.type === 'pipeline' && targetNode?.type === 'pipeline') {
          const ot: string[] = (sourceNode.data?.output_types as string[] | undefined) || [];
          const it: string[] = (targetNode.data?.input_types as string[] | undefined) || [];
          if (it.length === 0 || it.includes('*')) return true;
          const match = ot.some((o) =>
            it.some((i) => i.toLowerCase().trim() === o.toLowerCase().trim()),
          );
          if (!match) {
            changedEdges = true;
            return false;
          }
        }
        return true;
      });
      return changedEdges ? nextEdges : currentEdges;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- narrow deps to match legacy behavior (edge prune uses snapshot of `nodes`)
  }, [
    edges.length,
    nodes.length,
    localInputsSerialized,
    inputMetadataSerialized,
    availableTools.length,
    setNodes,
    setEdges,
  ]);

  useEffect(() => {
    if (!workflowId) return;

    fetch(apiUrl(`/workflows/${workflowId}`))
      .then((res) => res.json())
      .then(
        (data: {
          name: string;
          created_at?: number;
          updated_at?: number;
          pipelines: any[];
          edges: string[][];
        }) => {
          setWorkflowName(data.name);
          if (data.created_at) setCreatedAt(data.created_at);
          if (data.updated_at) setUpdatedAt(data.updated_at);

          const initialNodes: Node[] = [];
          const initialEdges: Edge[] = [];

          const catalog = catalogForLookup(availableTools.length > 0 ? availableTools : TOOL_REGISTRY_FALLBACK);

          if (data.pipelines) {
            data.pipelines.forEach((p: any, pIdx: number) => {
              const isInputSource = p.type === 'input_source';
              
              if (isInputSource) {
                // Create an Input Node
                initialNodes.push({
                  id: p.id,
                  type: 'input',
                  data: {
                    label: p.name || 'Input Source',
                    inputValue: localInputs[p.id] || '',
                    onInputChange: (...args: [string, string, string?]) => { 
                      updateLocalInput(...args); 
                      setHasUnsavedChanges(true); 
                    },
                    onModeChange: (...args: [string, "text" | "file"]) => { 
                      updateInputMode(...args); 
                      setHasUnsavedChanges(true); 
                    },
                    mode: inputMetadata[p.id]?.mode || 'text',
                    fileName: inputMetadata[p.id]?.fileName,
                  },
                  position: { x: p.x || 50, y: p.y || 50 },
                });
              } else {
                // Create a Stage (Pipeline) Node
                const pNodes = p.nodes || [];
                const toolsForNode = pNodes.map((t: any) => ({
                  id: t.id,
                  tool_id: t.tool,
                  label: t.tool.split('.').pop(),
                  icon: t.tool.includes('recon') ? 'search' : 'terminal',
                }));

                const { input_types, output_types } = computePipelineIoTypes(toolsForNode, catalog || TOOL_REGISTRY_FALLBACK);

                initialNodes.push({
                  id: p.id,
                  type: 'pipeline',
                  data: {
                    label: p.name,
                    type: p.type,
                    icon: p.type?.includes('pre') ? 'layers' : 'terminal',
                    tools: toolsForNode,
                    innerNodes: p.nodes || [],
                    innerEdges: p.edges || [],
                    onDelete: deleteNode,
                    onRename: renameNode,
                    onUpdateType: updatePipelineType,
                    onUpdateId: updateNodeId,
                    onInputChange: updateLocalInput,
                    inputValue: localInputs[p.id] || '',
                    input_types: input_types,
                    output_types: output_types,
                  },
                  position: { x: p.x || (pIdx * 400 + 50), y: p.y || 150 },
                });
              }
            });
          }

          if (data.edges) {
            data.edges.forEach((e: string[], eIdx: number) => {
              initialEdges.push({
                id: `e-wf-${eIdx}`,
                source: e[0],
                target: e[1],
              });
            });
          }
          
          setNodes(initialNodes);
          setEdges(initialEdges);
        },
      )
      .catch((err) => console.error('Failed to load workflow:', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per workflow id + stable callbacks
  }, [workflowId, availableTools, setNodes, setEdges, deleteNode, renameNode]);

  useEffect(() => {
    fetch(apiUrl('/tools'))
      .then((res) => res.json())
      .then((data: { tool_id: string; input_types?: string[]; output_types?: string[] }[]) => {
        setAvailableTools(
          data.map((t) => {
            const parts = t.tool_id.split('.');
            return {
              id: t.tool_id,
              name: parts[parts.length - 1] || t.tool_id,
              category: parts.length > 2 ? parts[parts.length - 2] : 'other',
              iconName: t.tool_id.includes('recon') ? 'search' : 'terminal',
              input_types: t.input_types || [],
              output_types: t.output_types || [],
            };
          }),
        );
      })
      .catch((err) => console.error('Failed to fetch tools:', err));
  }, []);

  const handleSaveWorkflow = useCallback(async () => {
    if (!workflowId) return;

    const pipelines = nodes
      .filter((n) => n.type === 'pipeline')
      .map((pNode) => {
        const rawInnerNodes = (pNode.data.innerNodes as any[]) || [];
        // React Flow nodes have a .data property; raw backend objects do not.
        const hasInnerData =
          rawInnerNodes.length > 0 && rawInnerNodes[0]?.data !== undefined;

        const internalTools = hasInnerData
          ? rawInnerNodes
              .filter((n) => n.type !== 'bridge')
              .map((n) => ({
                id: n.id,
                tool: n.data?.tool_id || '',
                position: n.position || { x: 0, y: 0 },
              }))
          : ((pNode.data.tools as { id: string; tool_id: string }[]) || []).map((t) => ({
              id: t.id,
              tool: t.tool_id,
            }));

        const internalEdges = hasInnerData
          ? (pNode.data.innerEdges as Edge[])
              .filter((e) => {
                const innerNodes = pNode.data.innerNodes as Node[];
                const source = innerNodes.find((inod) => inod.id === e.source);
                const target = innerNodes.find((inod) => inod.id === e.target);
                return source?.type !== 'bridge' && target?.type !== 'bridge';
              })
              .map((e) => [e.source, e.target])
          : internalTools
              .slice(0, -1)
              .map((t, i: number) => [t.id, internalTools[i + 1].id]);

        return {
          id: pNode.id,
          name: pNode.data.label,
          type: pNode.data.type || 'pipeline',
          nodes: internalTools,
          edges: internalEdges,
          input_types: pNode.data.input_types || [],
          output_types: pNode.data.output_types || [],
          x: pNode.position.x,
          y: pNode.position.y
        };
      });

    // 1. Combine all nodes (Pipelines and Inputs) into a single pipelines array for the frontend schema
    const combinedPipelines = [
      ...pipelines,
      ...nodes
        .filter((n) => n.type === 'input')
        .map((iNode) => ({
          id: iNode.id,
          name: iNode.data.label,
          type: 'input_source',
          x: iNode.position.x,
          y: iNode.position.y,
          nodes: [],
        })),
    ];

    // 2. All edges should be preserved for the frontend
    const workflowEdges = edges.filter(
      (e) => {
        const sourceNode = nodes.find((n) => n.id === e.source);
        const targetNode = nodes.find((n) => n.id === e.target);
        return sourceNode && targetNode;
      }
    );

    const workflowData = {
      id: workflowId,
      name: workflowName,
      pipelines: combinedPipelines,
      edges: workflowEdges.map((e) => [e.source, e.target]),
    };

    const formData = new FormData();
    formData.append('workflow', JSON.stringify(workflowData));
    
    // 3. Find the first input value to send as separate multipart field for backend optimization
    const inputNode = nodes.find(n => n.type === 'input');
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
  }, [nodes, edges, workflowId, workflowName, showToast, localInputs]);

  const handleRunWorkflow = useCallback(async () => {
    if (!workflowId) return;
    setIsRunning(true);
    try {
      const inputSources = nodes.filter((n) => n.type === 'input');
      const entryInputs = inputSources
        .map((n) => localInputs[n.id])
        .filter((v) => !!v && v.trim());

      const body: { initial_data?: Record<string, unknown> } = {};
      if (entryInputs.length > 0) {
        const combinedInput = entryInputs.join(',');
        body.initial_data = {
          id: `input_${Date.now()}`,
          types: ['raw_input'],
          value: {
            raw_input: combinedInput.split('\n').filter((l) => l.trim()).join(','),
          },
          timestamp: new Date().toISOString(),
        };
      }

      const res = await fetch(apiUrl(`/workflows/${workflowId}/execute`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'null',
      });
      if (res.ok) {
        const data = await res.json() as { run_id: string };
        setActiveRunId(data.run_id);
        setIsLogVisible(true);
        setNodeStatus({});
        showToast('Workflow execution started!', 'success');
      } else {
        showToast('Failed to start execution', 'error');
        setIsRunning(false);
      }
    } catch (err) {
      console.error('Run failed:', err);
      showToast('Error triggering workflow run', 'error');
      setIsRunning(false);
    }
  }, [workflowId, nodes, localInputs, showToast]);

  // Polling for status updates
  useEffect(() => {
    if (!activeRunId || !isRunning) return;

    const pollStatus = async () => {
      try {
        const res = await fetch(apiUrl(`/workflows/${workflowId}/runs/${activeRunId}/status`));
        if (!res.ok) return;

        const data = await res.json() as { 
          status: string; 
          completed_nodes: string[];
          running_nodes?: string[];
          error_nodes?: string[];
        };

        const newStatus: Record<string, 'pending' | 'running' | 'success' | 'error'> = {};
        
        // We need some logic to know which node is doing what.
        // For now, let's assume the API returns node specific status.
        // I should probably update the API for more detail, but for now:
        data.completed_nodes.forEach(nid => {
          // The nid from completed_nodes might be the storage_id "1-phase-pipe1-subfinder"
          // We need to map it back to the pipeline node ID "pipe1"
          const pipeIdMatch = nid.match(/pipe_\d+/);
          const pipeId = pipeIdMatch ? pipeIdMatch[0] : nid;
          newStatus[pipeId] = 'success';
        });

        setNodeStatus(prev => ({ ...prev, ...newStatus }));

        if (data.status === 'completed' || data.status === 'error') {
          setIsRunning(false);
          if (data.status === 'error') {
             showToast('Workflow execution encountered errors', 'error');
          } else {
             showToast('Workflow execution finished successfully', 'success');
          }
        }
      } catch (err) {
        console.error('Status poll failed', err);
      }
    };

    const timer = setInterval(pollStatus, 2000);
    return () => clearInterval(timer);
  }, [activeRunId, isRunning, workflowId, showToast]);

  // Sync nodeStatus into React Flow nodes
  useEffect(() => {
    setNodes(nds => nds.map(n => {
      if (nodeStatus[n.id] && n.data.status !== nodeStatus[n.id]) {
        return { ...n, data: { ...n.data, status: nodeStatus[n.id] } };
      }
      return n;
    }));
  }, [nodeStatus, setNodes]);

  const isValidConnection = useCallback((connection: Connection) => {
    const sourceNode = nodes.find((n) => n.id === connection.source);
    const targetNode = nodes.find((n) => n.id === connection.target);

    if (sourceNode?.type === 'input' && targetNode?.type === 'pipeline') {
      const outTypes: string[] = sourceNode.data?.output_types || ['raw_input'];
      const inTypes: string[] = targetNode.data?.input_types || [];

      if (inTypes.includes('*') || inTypes.length === 0) return true;

      return outTypes.some((ot) =>
        inTypes.some((it) => it.trim().toLowerCase() === ot.trim().toLowerCase()),
      );
    }

    if (sourceNode?.type === 'pipeline' && targetNode?.type === 'pipeline') {
      const outTypes: string[] = sourceNode.data?.output_types || [];
      const inTypes: string[] = targetNode.data?.input_types || [];

      if (inTypes.includes('*')) return true;
      if (inTypes.length === 0) return true;

      return outTypes.some((ot) =>
        inTypes.some((it) => it.trim().toLowerCase() === ot.trim().toLowerCase()),
      );
    }

    return true;
  }, [nodes]);

  const onConnect = useCallback(
    (params: Connection) => {
      if (!isValidConnection(params)) {
        showToast('Cannot connect incompatible pipelines: Data types do not match.', 'error');
        return;
      }
      setEdges((eds) => addEdge(params, eds));
      setHasUnsavedChanges(true);
    },
    [setEdges, isValidConnection, showToast],
  );

  const onDragStart = (
    event: DragEvent,
    type: string,
    label: string,
    extraData?: Record<string, unknown>,
  ) => {
    event.dataTransfer.setData('application/reactflow', type);
    event.dataTransfer.setData('label', label);
    if (extraData) {
      event.dataTransfer.setData('extraData', JSON.stringify(extraData));
    }
    event.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  // Tool management (add/remove/move) has been removed from the main editor 
  // as it is now managed exclusively through the Visual Editor (SubFlowModal).


  const openSubFlowEditor = useCallback(
    (pipelineId: string) => {
      const pipeline = nodes.find((n) => n.id === pipelineId);
      if (!pipeline) return;

      const catalog = catalogForLookup(availableTools);

      type ToolRow = {
        id: string;
        tool_id?: string;
        label?: string;
        icon?: string;
        input_types?: string[];
        output_types?: string[];
      };
      
      const toolsList = (pipeline.data.tools as ToolRow[] | undefined) || [];
      const storedInner = pipeline.data.innerNodes as Node[] | undefined;

      const rawStoredInner = (storedInner || []) as any[];
      // Raw backend objects ({id, tool, x, y}) do NOT have a .data property.
      // Only use storedInner if these are proper React Flow nodes.
      const hasRealInnerNodes = rawStoredInner.length > 0 && rawStoredInner[0]?.data !== undefined;

      // 1. Prepare base nodes (tools)
      let innerNodes: Node[] = hasRealInnerNodes
        ? rawStoredInner.map((nn: any) => {
            const { input_types, output_types } = mergeToolIoFromCatalog(
              catalog,
              nn.data.tool_id as string | undefined,
              nn.data.input_types as string[] | undefined,
              nn.data.output_types as string[] | undefined,
            );
            return {
              ...nn,
              data: {
                ...nn.data,
                input_types,
                output_types,
                onDelete: (tid: string) => setSubNodes((nds) => nds.filter((n) => n.id !== tid)),
              },
            };
          })
        : toolsList.map((t, i) => {
            const { input_types, output_types } = mergeToolIoFromCatalog(
              catalog,
              t.tool_id,
              t.input_types,
              t.output_types,
            );
            return {
              id: t.id,
              type: 'tool' as const,
              position: { x: 300, y: i * 100 + 50 },
              data: {
                ...t,
                tool_id: t.tool_id,
                label: t.label,
                icon: t.icon,
                input_types,
                output_types,
                onDelete: (tid: string) => setSubNodes((nds) => nds.filter((nn) => nn.id !== tid)),
              },
            };
          });

      // 2. Identify Bridge Nodes (External I/O)
      const incomingEdges = edges.filter((e) => e.target === pipelineId);
      const outgoingEdges = edges.filter((e) => e.source === pipelineId);

      const bridgeNodes: Node[] = [];
      
      // Input Bridges (from previous stages or global input)
      incomingEdges.forEach((edge, idx) => {
        const sourceNode = nodes.find(n => n.id === edge.source);
        if (sourceNode) {
          bridgeNodes.push({
            id: `bridge-in-${sourceNode.id}`,
            type: 'bridge',
            position: { x: 50, y: idx * 120 + 50 },
            dragHandle: '.no-drag', // Disable dragging if desired, or just let them move
            data: {
              label: sourceNode.data.label || sourceNode.id,
              bridgeType: 'input',
              types: sourceNode.data.output_types || (sourceNode.type === 'input' ? ['raw_input'] : []),
              isBridge: true
            },
            selectable: false,
            deletable: false,
          });
        }
      });

      // Output Bridges (to next stages)
      outgoingEdges.forEach((edge, idx) => {
        const targetNode = nodes.find(n => n.id === edge.target);
        if (targetNode) {
          bridgeNodes.push({
            id: `bridge-out-${targetNode.id}`,
            type: 'bridge',
            position: { x: 700, y: idx * 120 + 50 },
            data: {
              label: targetNode.data.label || targetNode.id,
              bridgeType: 'output',
              types: targetNode.data.input_types || [],
              isBridge: true
            },
            selectable: false,
            deletable: false,
          });
        }
      });

      const allNodes = [...bridgeNodes, ...innerNodes];

      // 3. Prepare Edges
      let finalEdges: Edge[] = (pipeline.data.innerEdges as Edge[] | undefined) || [];
      
      if (finalEdges.length === 0 && innerNodes.length > 0) {
        // Create default linear chain
        innerNodes.forEach((node, i) => {
          if (i < innerNodes.length - 1) {
            finalEdges.push({
              id: `se-${node.id}-${innerNodes[i + 1].id}`,
              source: node.id,
              target: innerNodes[i + 1].id,
              type: 'smoothstep',
            });
          }
        });

        // Auto-connect bridges to the chain if it's the first time
        const inputBridges = bridgeNodes.filter(n => n.data.bridgeType === 'input');
        const outputBridges = bridgeNodes.filter(n => n.data.bridgeType === 'output');
        
        if (inputBridges.length > 0) {
           inputBridges.forEach(ib => {
             finalEdges.push({
               id: `se-${ib.id}-${innerNodes[0].id}`,
               source: ib.id,
               target: innerNodes[0].id,
               type: 'smoothstep',
             });
           });
        }
        
        if (outputBridges.length > 0) {
           outputBridges.forEach(ob => {
             finalEdges.push({
               id: `se-${innerNodes[innerNodes.length - 1].id}-${ob.id}`,
               source: innerNodes[innerNodes.length - 1].id,
               target: ob.id,
               type: 'smoothstep',
             });
           });
        }
      }

      setSubNodes(allNodes);
      setSubEdges(finalEdges);
      setActiveSubFlowId(pipelineId);
    },
    [nodes, edges, availableTools, setSubNodes, setSubEdges],
  );

  const saveSubFlow = useCallback(() => {
    if (!activeSubFlowId) return;

    // 1. Validation Logic: Allowed orphan nodes as per user request.
    
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === activeSubFlowId) {
          // Filter out bridge nodes for the persistent tool list
          const persistentNodes = subNodes.filter(sn => !sn.data.isBridge);
          
          const tools = [...persistentNodes]
            .sort((a, b) => a.position.y - b.position.y)
            .map((sn) => ({
              id: sn.id,
              tool_id: sn.data.tool_id,
              label: sn.data.label,
              icon: sn.data.icon,
            }));

          const catalog = catalogForLookup(availableTools);
          const { input_types, output_types } = computePipelineIoTypes(tools, catalog);

          return {
            ...n,
            data: {
              ...n.data,
              tools,
              input_types,
              output_types,
              innerNodes: subNodes, 
              innerEdges: subEdges,
            },
          };
        }
        return n;
      }),
    );

    setActiveSubFlowId(null);
    showToast('Pipeline sequence updated', 'success');
  }, [activeSubFlowId, subNodes, subEdges, setNodes, showToast]);

  const handleAddStage = useCallback(() => {
    const pipelines = nodes.filter((n) => n.type === 'pipeline');
    const lastStage =
      pipelines.length > 0
        ? pipelines.reduce((prev, current) => (prev.position.x > current.position.x ? prev : current))
        : null;

    const newStageId = `pipe_${nodes.length + 1}`;
    const newStage: Node = {
      id: newStageId,
      type: 'pipeline',
      position: lastStage
        ? { x: lastStage.position.x + 400, y: lastStage.position.y }
        : { x: 50, y: 150 },
      data: {
        label: `New Stage ${nodes.length + 1}`,
        type: 'pipeline',
        tools: [],
        onDelete: deleteNode,
        onRename: renameNode,
        onInputChange: updateLocalInput,
        inputValue: localInputs[newStageId] || '',
        input_types: [],
        output_types: [],
      },
    };

    setNodes((nds) => nds.concat(newStage));
  }, [nodes, setNodes, deleteNode, renameNode, localInputs, updateLocalInput, updatePipelineType, updateNodeId]);

  const onDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();

      if (!reactFlowWrapper.current || !reactFlowInstance) return;
      const type = event.dataTransfer.getData('application/reactflow');
      const label = event.dataTransfer.getData('label');
      const extraDataRaw = event.dataTransfer.getData('extraData');
      const extraData = extraDataRaw ? (JSON.parse(extraDataRaw) as Record<string, unknown>) : {};

      let position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      // Center the node on the cursor based on its estimated/default dimensions
      if (type === 'stage' || type === 'pipeline') {
        position.x -= 130; // Half of 260px width
        position.y -= 60;  // Roughly half of height
      } else if (type === 'input') {
        position.x -= 100; // Half of 200px width
        position.y -= 40;  // Roughly half of height
      }

      // Tool drop logic simplified to respect visual-only editing


      if (type === 'tool') {
        showToast('Please open the Visual Editor to manage tool sequences.', 'info');
        return;
      }

      const newNodeId = `${type}_${Math.random().toString(36).slice(2, 7)}`;
      const newNode: Node = {
        id: newNodeId,
        type: type === 'stage' ? 'pipeline' : 'input',
        position,
        data: {
          label,
          type: extraData.type || 'pipeline',
          icon: extraData.iconName || 'terminal',
          tools: [],
          onDelete: deleteNode,
          onUpdateId: updateNodeId,
          onInputChange: updateLocalInput,
          onModeChange: updateInputMode,
          inputValue: localInputs[newNodeId] || '',
          mode: inputMetadata[newNodeId]?.mode || 'text',
          fileName: inputMetadata[newNodeId]?.fileName,
          input_types: [],
          output_types: type === 'input' ? ['raw_input'] : [],
        },
      };

      setNodes((nds) => nds.concat(newNode));
      setHasUnsavedChanges(true);
    },
    [
      reactFlowInstance,
      setNodes,
      deleteNode,
      renameNode,
      selectedNodeId,
      nodes,
      showToast,
      updateInputMode,
      updateLocalInput,
      localInputs,
      inputMetadata,
    ],
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  const onPropertiesDrop = useCallback(
    (e: DragEvent) => {
      const dragType = e.dataTransfer.getData('application/reactflow');
      if (dragType === 'tool') {
        showToast('Tool sequences are now managed exclusively via the Visual Editor.', 'info');
      }
    },
    [showToast],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50">
      <EditorTopBar
        workflowName={workflowName}
        onSave={handleSaveWorkflow}
        onRun={handleRunWorkflow}
        isRunning={isRunning}
        hasUnsavedChanges={hasUnsavedChanges}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EditorSidebar onDragStart={onDragStart} onAddStage={handleAddStage} />

        <main 
          className={`relative min-h-0 min-w-0 flex-1 bg-slate-50 ${Object.values(nodeStatus).includes('error') ? 'canvas-error' : ''}`} 
          ref={reactFlowWrapper}
        >
          <ReactFlowProvider>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={isRunning ? undefined : onNodesChange}
              onEdgesChange={isRunning ? undefined : onEdgesChange}
              onConnect={isRunning ? undefined : onConnect}
              onInit={setReactFlowInstance}
              onDrop={isRunning ? undefined : onDrop}
              onDragOver={onDragOver}
              onSelectionChange={onSelectionChange}
              onNodeDoubleClick={(_e, node) => {
                if (node.type === 'pipeline' && !isRunning) {
                  openSubFlowEditor(node.id);
                }
              }}
              nodeTypes={nodeTypes}
              nodesDraggable={!isRunning}
              nodesConnectable={!isRunning}
              elementsSelectable={!isRunning}
              isValidConnection={isValidConnection}
              defaultEdgeOptions={defaultEdgeOptions}
              fitView
              minZoom={0.2}
            >
              <Background color="#f1f3f5" gap={25} variant={BackgroundVariant.Dots} />
              <Controls showInteractive={false} />
            </ReactFlow>
          </ReactFlowProvider>
        </main>

        <PropertiesPanel
          selectedNode={selectedNode}
          onDragOver={onDragOver}
          onDrop={onPropertiesDrop}
          onRename={renameNode}
          onDelete={deleteNode}
          onOpenSubFlowEditor={openSubFlowEditor}
          onSaveWorkflow={handleSaveWorkflow}
          onFetchInput={async (id: string) => {
            try {
              const res = await fetch(apiUrl(`/workflows/${workflowId}/input`));
              const data = (await res.json()) as { content: string };
              updateLocalInput(id, data.content);
              showToast('Input targets loaded successfully', 'success');
            } catch (err) {
              showToast('Failed to load targets', 'error');
            }
          }}
          createdAt={createdAt}
          updatedAt={updatedAt}
        />
      </div>

      <ToastStack toasts={toasts} />

      <input
        id="node-file-upload"
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const nodeId = (window as unknown as { activeFileUploadNodeId?: string }).activeFileUploadNodeId;
          if (file && nodeId) {
            const reader = new FileReader();
            reader.onload = (res) => {
              updateLocalInput(nodeId, res.target?.result as string, file.name);
              setHasUnsavedChanges(true);
            };
            reader.readAsText(file);
          }
        }}
      />

      <SubFlowModal
        activeSubFlowId={activeSubFlowId}
        workflowNodes={nodes}
        subNodes={subNodes}
        subEdges={subEdges}
        onSubNodesChange={onSubNodesChange}
        onSubEdgesChange={onSubEdgesChange}
        setSubNodes={setSubNodes}
        setSubEdges={setSubEdges}
        availableTools={availableTools}
        nodeTypes={nodeTypes}
        onClose={() => setActiveSubFlowId(null)}
        onSave={saveSubFlow}
      />

      <LogViewer
        workflowId={workflowId || ''}
        runId={activeRunId}
        isVisible={isLogVisible}
        onToggle={() => setIsLogVisible(!isLogVisible)}
        pipelines={nodes
          .filter((n) => n.type === 'pipeline')
          .map((n) => ({ id: n.id, name: n.data.label as string }))}
      />
    </div>
  );
}
