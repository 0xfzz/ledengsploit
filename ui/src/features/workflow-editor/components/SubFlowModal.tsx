import type { Connection, Edge, Node, NodeTypes, OnEdgesChange, OnNodesChange } from 'reactflow';
import ReactFlow, {
  Background,
  Controls,
  BackgroundVariant,
  ReactFlowProvider,
  addEdge
} from 'reactflow';
import { useState, useMemo, useCallback, type Dispatch, type SetStateAction } from 'react';
import {
  X, Zap, History, FileText, Save
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { SearchBar } from '../../../components/ui/SearchBar';
import { availableToolsBackup } from '../constants';

type ToolRow = {
  id: string;
  name: string;
  category: string;
  iconName: string;
  input_types?: string[];
  output_types?: string[];
};

type SubFlowModalProps = {
  open: boolean;
  pipelineId: string;
  pipelineName: string;
  availableTools: any[];
  nodes: Node[];
  edges: Edge[];
  setNodes: Dispatch<SetStateAction<Node[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onClose: () => void;
  onSave: (nodes: Node[], edges: Edge[]) => void;
  nodeTypes: NodeTypes;
};

export function SubFlowModal({
  open,
  pipelineId,
  pipelineName,
  availableTools,
  nodes,
  edges,
  setNodes,
  setEdges,
  onNodesChange,
  onEdgesChange,
  onClose,
  onSave,
  nodeTypes,
}: SubFlowModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [rfInstance, setRfInstance] = useState<any>(null);

  const tools = availableTools.length > 0 ? availableTools : availableToolsBackup;

  const groupedTools = useMemo(() => {
    const filtered = tools.filter(t =>
      (t.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      (t.category?.toLowerCase() || '').includes(searchQuery.toLowerCase())
    );

    return filtered.reduce((acc, tool) => {
      const cat = tool.category || 'other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(tool);
      return acc;
    }, {} as Record<string, ToolRow[]>);
  }, [tools, searchQuery]);

  const onDragStart = (event: React.DragEvent, tool: ToolRow) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(tool));
    event.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const toolDataStr = event.dataTransfer.getData('application/reactflow');
      if (!rfInstance || !toolDataStr) return;
      const tool = JSON.parse(toolDataStr) as ToolRow;

      let position = rfInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      position.x -= 80;
      position.y -= 25;

      const newNodeId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setNodes((nds) => [
        ...nds,
        {
          id: newNodeId,
          type: 'tool',
          position,
          data: {
            toolId: tool.id,
            label: tool.name,
            icon: tool.iconName,
            input_types: tool.input_types || [],
            output_types: tool.output_types || [],
            onDelete: (id: string) =>
              setNodes((inner) => inner.filter((n) => n.id !== id)),
          },
        },
      ]);
    },
    [setNodes, rfInstance, pipelineId],
  );

  if (!open) return null;

  return (
    <div className="overlay-fade-in fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/70 p-10 backdrop-blur-md">
      <div className="flex h-[85vh] w-[95vw] max-w-[1600px] flex-col overflow-hidden rounded-xl border-2 border-slate-300 bg-white ring-1 ring-slate-300">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-8">
          <div className="flex items-center gap-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-800"
            >
              <X size={20} strokeWidth={2.5} />
            </Button>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <Badge variant="primary">Sequencer</Badge>
                <h2 className="text-xl font-bold text-slate-900">{pipelineName}</h2>
              </div>
              <p className="text-xs font-bold text-slate-400 uppercase">Pipeline Orchestration Editor</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={<Save size={18} />}
              onClick={() => onSave(nodes, edges)}
            >
              Commit Changes
            </Button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[240px] flex-col border-r border-slate-200 bg-white">
            <div className="p-5 overflow-hidden">
              <SearchBar
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex-1 overflow-y-auto px-4 space-y-4 mt-4">
              {Object.entries(groupedTools).map(([category, catTools]) => {
                return (
                  <div key={category} className="space-y-2">
                    <div className="text-xs font-bold uppercase text-[#94a3b8]">
                      {category}
                    </div>

                    <div className="flex flex-col gap-2">
                      {(catTools as ToolRow[]).map((tool) => (
                        <div
                          key={tool.id}
                          draggable
                          onDragStart={(e) => onDragStart(e, tool)}
                          className="group flex cursor-grab active:cursor-grabbing items-center gap-4 px-2 py-1.5 hover:bg-slate-100/50 rounded-md transition-colors"
                        >
                          <Zap size={14} strokeWidth={2} className="text-[#94a3b8]" />
                          <span className="text-sm font-bold uppercase text-[#64748b] transition-colors group-hover:text-blue-600 truncate">{tool.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

          </aside>

          <div className="relative min-h-0 min-w-0 flex-1 bg-[#f4f6f8]">
            <ReactFlowProvider>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                nodeTypes={nodeTypes}
                isValidConnection={(connection: Connection) => {
                  const sourceNode = nodes.find(n => n.id === connection.source);
                  const targetNode = nodes.find(n => n.id === connection.target);
                  if (!sourceNode || !targetNode) return false;

                  let sourceTypes: string[] = [];
                  let targetTypes: string[] = [];

                  // Extract output types from source
                  if (sourceNode.type === 'bridge' && sourceNode.data.bridgeType === 'input') {
                    sourceTypes = sourceNode.data.types || [];
                  } else {
                    sourceTypes = sourceNode.data.output_types || [];
                  }

                  // Extract input types from target
                  if (targetNode.type === 'bridge' && targetNode.data.bridgeType === 'output') {
                    targetTypes = targetNode.data.types || [];
                  } else {
                    targetTypes = targetNode.data.input_types || [];
                  }

                  // * wildcard allows anything
                  if (sourceTypes.includes('*') || targetTypes.includes('*')) return true;
                  
                  const sTypes = sourceTypes.map(t => t.toLowerCase());
                  const tTypes = targetTypes.map(t => t.toLowerCase());

                  // Allow matches
                  return sTypes.some(t => tTypes.includes(t));
                }}
                onConnect={(params: Connection) => setEdges((eds) => addEdge(params, eds))}
                onInit={setRfInstance}
                onDragOver={onDragOver}
                onDrop={onDrop}
                fitView
                minZoom={0.2}
                zoomOnDoubleClick={false}
              >
                <Background color="#cbd5e1" gap={20} variant={BackgroundVariant.Dots} />
                <Controls />
              </ReactFlow>
            </ReactFlowProvider>
          </div>
        </div>
      </div>
    </div>
  );
}
