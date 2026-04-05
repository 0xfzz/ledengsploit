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
import { defaultEdgeOptions, availableToolsBackup } from './constants';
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
import { EditorTopBar } from './components/EditorTopBar';
import { EditorSidebar } from './components/EditorSidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { SubFlowModal } from './components/SubFlowModal';

export default function WorkflowEditorPage() {
  const { workflowId } = useParams();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [reactFlowInstance, setReactFlowInstance] = useState<{
    screenToFlowPosition: (p: { x: number; y: number }) => { x: number; y: number };
    getNodes: () => Node[];
  } | null>(null);
  const [availableTools, setAvailableTools] = useState<ToolCatalogEntry[]>([]);
  const [workflowName, setWorkflowName] = useState('New Workflow');
  const [isRunning, setIsRunning] = useState(false);
  const [localInputs, setLocalInputs] = useState<Record<string, string>>({});
  const [inputMetadata, setInputMetadata] = useState<
    Record<string, { mode: 'text' | 'file'; fileName?: string }>
  >({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeSubFlowId, setActiveSubFlowId] = useState<string | null>(null);
  const [subNodes, setSubNodes, onSubNodesChange] = useNodesState([]);
  const [subEdges, setSubEdges, onSubEdgesChange] = useEdgesState([]);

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

  const updateInputType = useCallback(
    (id: string, type: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, output_types: [type] } } : n)),
      );
    },
    [setNodes],
  );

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
    },
    [setNodes, setEdges],
  );

  const renameNode = useCallback(
    (id: string, newLabel: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: newLabel } } : n)),
      );
    },
    [setNodes],
  );

  const nodeTypes = useMemo(
    () => ({
      pipeline: PipelineNode,
      tool: ToolNode,
      input: InputNode,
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
                onModeChange: updateInputMode,
                onInputChange: updateLocalInput,
                onTypeChange: updateInputType,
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
          pipelines: {
            id: string;
            name: string;
            type?: string;
            nodes: { id: string; tool: string }[];
            input_types?: string[];
            output_types?: string[];
          }[];
          edges: string[][];
        }) => {
        setWorkflowName(data.name);

        const initialNodes: Node[] = [];
        const initialEdges: Edge[] = [];

        data.pipelines.forEach((p, pIdx) => {
          const pNodes = p.nodes || [];
          const toolsForNode = pNodes.map((t) => ({
            id: t.id,
            tool_id: t.tool,
            label: t.tool.split('.').pop(),
            icon: t.tool.includes('recon') ? 'search' : 'terminal',
          }));

          const computedIo = computePipelineIoTypes(toolsForNode, TOOL_REGISTRY_FALLBACK);
          const hasComputedIo =
            computedIo.input_types.length > 0 || computedIo.output_types.length > 0;
          const inputTypes =
            toolsForNode.length > 0 && hasComputedIo
              ? computedIo.input_types
              : (p.input_types ?? []);
          const outputTypes =
            toolsForNode.length > 0 && hasComputedIo
              ? computedIo.output_types
              : (p.output_types ?? []);

          initialNodes.push({
            id: p.id,
            type: 'pipeline',
            data: {
              label: p.name,
              type: p.type,
              tools: toolsForNode,
              onDelete: deleteNode,
              onRename: renameNode,
              onInputChange: updateLocalInput,
              onModeChange: updateInputMode,
              onTypeChange: updateInputType,
              inputValue: localInputs[p.id] || '',
              input_types: inputTypes,
              output_types: outputTypes,
            },
            position: { x: pIdx * 400 + 50, y: 150 },
          });
        });

        data.edges.forEach((e: string[], eIdx: number) => {
          initialEdges.push({
            id: `e-wf-${eIdx}`,
            source: e[0],
            target: e[1],
          });
        });
        setNodes(initialNodes);
        setEdges(initialEdges);
        },
      )
      .catch((err) => console.error('Failed to load workflow:', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per workflow id + stable callbacks
  }, [workflowId, setNodes, setEdges, deleteNode, renameNode]);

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
        const hasInnerData =
          pNode.data.innerNodes && (pNode.data.innerNodes as unknown[]).length > 0;

        const internalTools = hasInnerData
          ? (pNode.data.innerNodes as Node[]).map((n) => ({
              id: n.id,
              tool: n.data.tool_id,
              position: n.position,
            }))
          : ((pNode.data.tools as { id: string; tool_id: string }[]) || []).map((t) => ({
              id: t.id,
              tool: t.tool_id,
            }));

        const internalEdges = hasInnerData
          ? (pNode.data.innerEdges as Edge[]).map((e) => [e.source, e.target])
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
        };
      });

    const workflowEdges = edges.filter(
      (e) =>
        nodes.find((n) => n.id === e.source)?.type === 'pipeline' &&
        nodes.find((n) => n.id === e.target)?.type === 'pipeline',
    );

    const workflowData = {
      id: workflowId,
      name: workflowName,
      pipelines,
      edges: workflowEdges.map((e) => [e.source, e.target]),
    };

    try {
      const res = await fetch(apiUrl('/workflows'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workflowData),
      });
      if (res.ok) {
        showToast('Workflow saved successfully!', 'success');
      }
    } catch (err) {
      console.error('Save failed:', err);
      showToast('Failed to save workflow', 'error');
    }
  }, [nodes, edges, workflowId, workflowName, showToast]);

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
        body: JSON.stringify(body.initial_data ?? null),
      });
      if (res.ok) {
        showToast('Workflow execution started with node targets!', 'success');
      } else {
        showToast('Failed to start execution', 'error');
      }
    } catch (err) {
      console.error('Run failed:', err);
      showToast('Error triggering workflow run', 'error');
    } finally {
      setIsRunning(false);
    }
  }, [workflowId, nodes, localInputs, showToast]);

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

  const addToolToPipeline = useCallback(
    (pipelineId: string, toolId: string) => {
      const tools = availableTools.length > 0 ? availableTools : availableToolsBackup;
      const tool = tools.find((t) => t.id === toolId || t.id.endsWith(`.${toolId}`));

      if (!tool) {
        showToast(`Tool "${toolId}" not found.`, 'error');
        return;
      }

      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === pipelineId) {
            const newTool = {
              id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              tool_id: tool.id,
              label: tool.name,
              icon: tool.iconName || 'terminal',
              input_types: tool.input_types || [],
              output_types: tool.output_types || [],
            };
            const updatedTools = [...((n.data.tools as unknown[] | undefined) || []), newTool];

            const updatedInnerNodes = n.data.innerNodes ? [...(n.data.innerNodes as Node[])] : null;
            const updatedInnerEdges = n.data.innerEdges ? [...(n.data.innerEdges as Edge[])] : null;

            if (updatedInnerNodes) {
              const newNode: Node = {
                id: newTool.id,
                type: 'tool',
                position: { x: 250, y: updatedInnerNodes.length * 80 + 50 },
                data: {
                  tool_id: newTool.tool_id,
                  label: newTool.label,
                  icon: newTool.icon,
                  input_types: newTool.input_types,
                  output_types: newTool.output_types,
                  onDelete: (tid: string) =>
                    setSubNodes((inds) => inds.filter((inod) => inod.id !== tid)),
                },
              };
              updatedInnerNodes.push(newNode);

              if (updatedInnerNodes.length > 1) {
                const prevNode = updatedInnerNodes[updatedInnerNodes.length - 2];
                updatedInnerEdges?.push({
                  id: `se-${prevNode.id}-${newNode.id}`,
                  source: prevNode.id,
                  target: newNode.id,
                  type: 'smoothstep',
                });
              }
            }

            showToast(`Added ${tool.name} to ${n.data.label}`, 'success');
            return {
              ...n,
              data: {
                ...n.data,
                tools: updatedTools,
                innerNodes: updatedInnerNodes,
                innerEdges: updatedInnerEdges,
              },
            };
          }
          return n;
        }),
      );
    },
    [availableTools, setNodes, showToast, setSubNodes],
  );

  const removeToolFromPipeline = useCallback(
    (pipelineId: string, toolInternalId: string) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === pipelineId) {
            const updatedTools = ((n.data.tools as { id: string }[]) || []).filter(
              (t) => t.id !== toolInternalId,
            );

            const updatedInnerNodes = n.data.innerNodes
              ? (n.data.innerNodes as Node[]).filter((inod) => inod.id !== toolInternalId)
              : null;
            const updatedInnerEdges = n.data.innerEdges
              ? (n.data.innerEdges as Edge[]).filter(
                  (e) => e.source !== toolInternalId && e.target !== toolInternalId,
                )
              : null;

            return {
              ...n,
              data: {
                ...n.data,
                tools: updatedTools,
                innerNodes: updatedInnerNodes,
                innerEdges: updatedInnerEdges,
              },
            };
          }
          return n;
        }),
      );
    },
    [setNodes],
  );

  const moveToolInPipeline = useCallback(
    (pipelineId: string, toolInternalId: string, direction: 'up' | 'down') => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === pipelineId) {
            const tools = [...((n.data.tools as unknown[] | undefined) || [])] as {
              id: string;
            }[];
            const index = tools.findIndex((t) => t.id === toolInternalId);
            if (index === -1) return n;

            const newIndex = direction === 'up' ? index - 1 : index + 1;
            if (newIndex >= 0 && newIndex < tools.length) {
              const moved = tools.splice(index, 1)[0];
              tools.splice(newIndex, 0, moved);

              let updatedInnerNodes = n.data.innerNodes ? [...(n.data.innerNodes as Node[])] : null;
              if (updatedInnerNodes) {
                updatedInnerNodes = tools.map((t, idx) => {
                  const existingNode = updatedInnerNodes?.find((nod) => nod.id === t.id);
                  return {
                    ...existingNode!,
                    position: { x: existingNode?.position.x || 250, y: idx * 80 + 50 },
                  };
                });
              }

              return {
                ...n,
                data: {
                  ...n.data,
                  tools,
                  innerNodes: updatedInnerNodes,
                },
              };
            }
            return n;
          }
          return n;
        }),
      );
    },
    [setNodes],
  );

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

      const innerNodes: Node[] = storedInner?.length
        ? storedInner.map((nn) => {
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
              position: { x: 100, y: i * 80 + 50 },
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

      const innerEdges =
        (pipeline.data.innerEdges as Edge[] | undefined) ||
        innerNodes.slice(0, -1).map((nn: Node, i: number) => ({
          id: `se-${nn.id}-${innerNodes[i + 1]!.id}`,
          source: nn.id,
          target: innerNodes[i + 1]!.id,
          type: 'smoothstep',
        }));

      setSubNodes(innerNodes);
      setSubEdges(innerEdges);
      setActiveSubFlowId(pipelineId);
    },
    [nodes, availableTools, setSubNodes, setSubEdges],
  );

  const saveSubFlow = useCallback(() => {
    if (!activeSubFlowId) return;

    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === activeSubFlowId) {
          const tools = [...subNodes]
            .sort((a, b) => a.position.y - b.position.y)
            .map((sn) => ({
              id: sn.id,
              tool_id: sn.data.tool_id,
              label: sn.data.label,
              icon: sn.data.icon,
            }));

          return {
            ...n,
            data: {
              ...n.data,
              tools,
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

    if (lastStage) {
      const newEdge: Edge = {
        id: `e_${lastStage.id}_${newStageId}`,
        source: lastStage.id,
        target: newStageId,
      };
      setEdges((eds) => addEdge(newEdge, eds));
    }
  }, [nodes, setNodes, setEdges, deleteNode, renameNode, localInputs, updateLocalInput]);

  const onDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();

      if (!reactFlowWrapper.current || !reactFlowInstance) return;
      const type = event.dataTransfer.getData('application/reactflow');
      const label = event.dataTransfer.getData('label');
      const extraDataRaw = event.dataTransfer.getData('extraData');
      const extraData = extraDataRaw ? (JSON.parse(extraDataRaw) as Record<string, unknown>) : {};

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const droppedOnNode = reactFlowInstance.getNodes().find((node: Node) => {
        if (node.type !== 'pipeline') return false;
        const { x, y } = node.position;
        const width = 260;
        const height = 150;
        return (
          position.x >= x &&
          position.x <= x + width &&
          position.y >= y &&
          position.y <= y + height
        );
      });

      if (type === 'tool') {
        const targetPipelineId = droppedOnNode?.id || selectedNodeId;
        const targetNode = nodes.find((n) => n.id === targetPipelineId);

        if (targetNode && targetNode.type === 'pipeline') {
          addToolToPipeline(targetNode.id, label);
          return;
        }
        showToast('Select a pipeline node first to add tools.', 'info');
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
          onRename: renameNode,
          onInputChange: updateLocalInput,
          onModeChange: updateInputMode,
          onTypeChange: updateInputType,
          inputValue: localInputs[newNodeId] || '',
          mode: 'text',
          input_types: [],
          output_types: type === 'input' ? ['raw_input'] : [],
        },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [
      reactFlowInstance,
      setNodes,
      deleteNode,
      renameNode,
      selectedNodeId,
      nodes,
      addToolToPipeline,
      showToast,
      updateInputMode,
      updateInputType,
      updateLocalInput,
      localInputs,
    ],
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);

  const onPropertiesDrop = useCallback(
    (e: DragEvent) => {
      if (selectedNode?.type === 'pipeline') {
        const label = e.dataTransfer.getData('label');
        const dragType = e.dataTransfer.getData('application/reactflow');
        if (dragType === 'tool') {
          addToolToPipeline(selectedNode.id, label);
        } else {
          showToast('Drop tools here to add them to the pipeline sequence.', 'info');
        }
      }
    },
    [selectedNode, addToolToPipeline, showToast],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50">
      <EditorTopBar
        workflowName={workflowName}
        onSave={handleSaveWorkflow}
        onRun={handleRunWorkflow}
        isRunning={isRunning}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EditorSidebar onDragStart={onDragStart} onAddStage={handleAddStage} />

        <main className="relative min-h-0 min-w-0 flex-1 bg-slate-50" ref={reactFlowWrapper}>
          <ReactFlowProvider>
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
              nodeTypes={nodeTypes}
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
          onAddToolToPipeline={addToolToPipeline}
          onRemoveToolFromPipeline={removeToolFromPipeline}
          onMoveToolInPipeline={moveToolInPipeline}
          onOpenSubFlowEditor={openSubFlowEditor}
          onSaveWorkflow={handleSaveWorkflow}
        />
      </div>

      <ToastStack toasts={toasts} />

      <input
        id="node-file-upload"
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const nodeId = (window as unknown as { activeFileUploadNodeId?: string })
            .activeFileUploadNodeId;
          const node = nodes.find((n) => n.id === nodeId);
          if (file && nodeId && node) {
            const reader = new FileReader();
            reader.onload = (res) =>
              (node.data.onInputChange as (id: string, v: string, fn?: string) => void)?.(
                nodeId,
                res.target?.result as string,
                file.name,
              );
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
    </div>
  );
}
