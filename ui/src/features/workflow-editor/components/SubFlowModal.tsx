import type { Connection, Edge, Node, NodeTypes, OnEdgesChange, OnNodesChange } from 'reactflow';
import ReactFlow, { addEdge, Background, Controls, BackgroundVariant } from 'reactflow';
import { useState, type Dispatch, type SetStateAction, useMemo, useCallback } from 'react';
import { 
  Search, ChevronDown, ChevronUp, GripVertical, 
  SearchCode, ShieldCheck, 
  Bug, TerminalSquare, Compass, Box, Activity, 
  Layers, Info, Save, ChevronRight
} from 'lucide-react';
import { IconMap } from '../nodes/IconMap';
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
  activeSubFlowId: string | null;
  workflowNodes: Node[];
  subNodes: Node[];
  subEdges: Edge[];
  onSubNodesChange: OnNodesChange;
  onSubEdgesChange: OnEdgesChange;
  setSubNodes: Dispatch<SetStateAction<Node[]>>;
  setSubEdges: Dispatch<SetStateAction<Edge[]>>;
  availableTools: ToolRow[];
  nodeTypes: NodeTypes;
  onClose: () => void;
  onSave: () => void;
};

const CATEGORY_ICONS: Record<string, any> = {
  recon: SearchCode,
  scanner: ShieldCheck,
  exploit: Bug,
  preprocessor: TerminalSquare,
  postprocess: Compass,
  utility: Box,
  default: Layers
};

export function SubFlowModal({
  activeSubFlowId,
  workflowNodes,
  subNodes,
  subEdges,
  onSubNodesChange,
  onSubEdgesChange,
  setSubNodes,
  setSubEdges,
  availableTools,
  nodeTypes,
  onClose,
  onSave,
}: SubFlowModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    recon: true,
    scanner: true,
    preprocessor: true
  });
  const [rfInstance, setRfInstance] = useState<any>(null);
  
  const tools = availableTools.length > 0 ? availableTools : availableToolsBackup;
  const editingLabel = workflowNodes.find((n) => n.id === activeSubFlowId)?.data.label;

  const groupedTools = useMemo(() => {
    const filtered = tools.filter(t => 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase())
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

      // Center the node on the cursor (ToolNode is ~160x50)
      position.x -= 80;
      position.y -= 25;

      const newNodeId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setSubNodes((nds) => [
        ...nds,
        {
          id: newNodeId,
          type: 'tool',
          position,
          data: {
            tool_id: tool.id,
            label: tool.name,
            icon: tool.iconName,
            input_types: tool.input_types || [],
            output_types: tool.output_types || [],
            onDelete: (id: string) =>
              setSubNodes((inner) => inner.filter((n) => n.id !== id)),
          },
        },
      ]);
    },
    [setSubNodes, rfInstance],
  );

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  if (!activeSubFlowId) return null;

  return (
    <div className="overlay-fade-in fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/70 p-10 backdrop-blur-md">
      <div className="flex h-[85vh] w-[95vw] max-w-[1600px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-slate-100 bg-white px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Activity size={20} />
            </div>
            <div className="flex flex-col">
              <span className="text-[0.65rem] font-bold uppercase tracking-widest text-primary/60">
                Sub-flow Sequencer
              </span>
              <span className="text-[1.1rem] font-bold text-slate-900">
                {String(editingLabel ?? 'Unnamed Stage')}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="mr-4 hidden items-center gap-6 md:flex">
               <div className="flex items-center gap-2 text-[0.8rem] text-slate-500">
                  <div className="h-2 w-2 rounded-full bg-amber-400"></div>
                  <span>Input Bridge</span>
               </div>
               <div className="flex items-center gap-2 text-[0.8rem] text-slate-500">
                  <div className="h-2 w-2 rounded-full bg-indigo-400"></div>
                  <span>Output Bridge</span>
               </div>
            </div>
            
            <button
              type="button"
              className="cursor-pointer rounded-lg border-0 bg-transparent px-4 py-2 text-[0.9rem] font-medium text-slate-500 transition-all hover:bg-slate-100 hover:text-slate-900"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-[0.9rem] font-bold text-white shadow-lg shadow-slate-900/20 transition-all hover:scale-[1.02] hover:bg-slate-800"
              onClick={onSave}
            >
              <Save size={18} />
              Apply Changes
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[320px] flex-col border-r border-slate-100 bg-slate-50/50">
            <div className="p-4 border-b border-slate-100 bg-white">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search tools..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-[0.85rem] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {Object.entries(groupedTools).map(([category, catTools]) => {
                const CatIcon = CATEGORY_ICONS[category.toLowerCase()] || CATEGORY_ICONS.default;
                const isExpanded = expandedCategories[category.toLowerCase()];
                
                return (
                  <div key={category} className="space-y-2">
                    <button 
                      onClick={() => toggleCategory(category.toLowerCase())}
                      className="flex w-full items-center justify-between rounded-lg bg-white p-2.5 shadow-sm border border-slate-200/60 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-6 w-6 items-center justify-center rounded bg-slate-100 text-slate-500">
                          <CatIcon size={14} />
                        </div>
                        <span className="text-[0.75rem] font-bold uppercase tracking-wider text-slate-600">
                          {category}
                        </span>
                      </div>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    
                    {isExpanded && (
                      <div className="grid grid-cols-1 gap-2 pl-1">
                        {catTools.map((tool) => (
                          <div
                            key={tool.id}
                            draggable
                            onDragStart={(e) => onDragStart(e, tool)}
                            className="group flex cursor-grab active:cursor-grabbing items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-[0.85rem] shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
                          >
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-primary transition-colors group-hover:bg-primary/10">
                              <IconMap name={tool.iconName} size={16} />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span className="font-bold text-slate-800 truncate">{tool.name}</span>
                              <div className="flex items-center gap-1.5 text-[0.65rem] text-slate-400 font-medium">
                                <span>{tool.input_types?.[0] || '*'}</span>
                                <ChevronRight size={10} />
                                <span>{tool.output_types?.[0] || '*'}</span>
                              </div>
                            </div>
                            <GripVertical size={14} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            
            <div className="p-4 border-t border-slate-100 bg-white">
              <div className="rounded-lg bg-primary/5 p-3 flex items-start gap-3">
                <Info size={16} className="text-primary mt-0.5" />
                <p className="text-[0.7rem] leading-relaxed text-primary/80 font-medium">
                  Drag and drop tools onto the canvas to build your pipeline sequence.
                </p>
              </div>
            </div>
          </aside>

          <div className="relative min-h-0 min-w-0 flex-1 bg-slate-50/30">
            <ReactFlow
              nodes={subNodes}
              edges={subEdges}
              onNodesChange={onSubNodesChange}
              onEdgesChange={onSubEdgesChange}
              nodeTypes={nodeTypes}
              onConnect={(params: Connection) => setSubEdges((eds) => addEdge(params, eds))}
              onInit={setRfInstance}
              onDragOver={onDragOver}
              onDrop={onDrop}
              isValidConnection={(connection) => {
                const sourceNode = subNodes.find((n) => n.id === connection.source);
                const targetNode = subNodes.find((n) => n.id === connection.target);
                if (!sourceNode || !targetNode) return true;

                const outputs = (sourceNode.data.output_types as string[] | undefined) || 
                                (sourceNode.data.isBridge && sourceNode.data.bridgeType === 'input' ? sourceNode.data.types : []);
                
                const inputs = (targetNode.data.input_types as string[] | undefined) || 
                               (targetNode.data.isBridge && targetNode.data.bridgeType === 'output' ? targetNode.data.types : []);

                if (inputs.includes('*') || outputs.includes('*')) return true;
                if (outputs.length === 0 || inputs.length === 0) return true;

                return outputs.some(
                  (ot: string) =>
                    inputs.includes(ot) || ot === 'any' || inputs.includes('any'),
                );
              }}
              onNodesDelete={(deleted) => {
                // Prevent deleting bridge nodes
                const rest = deleted.filter(n => n.data?.isBridge);
                if (rest.length > 0) {
                  // If some bridge nodes were in the selection, they are filtered out in onNodesChange/delete logic
                  // React Flow handles this via 'deletable: false' set in node data which we already did in openSubFlowEditor
                }
              }}
              fitView
            >
              <Background color="#cbd5e1" gap={20} variant={BackgroundVariant.Dots} />
              <Controls />
            </ReactFlow>
            
            <div className="absolute bottom-6 left-6 pointer-events-none">
              <div className="rounded-full bg-white/80 backdrop-blur-md border border-slate-200 px-4 py-2 shadow-sm flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span className="text-[0.7rem] font-bold text-slate-500 uppercase tracking-tight">Stage Input</span>
                 </div>
                 <div className="h-3 w-px bg-slate-200"></div>
                 <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-500"></span>
                    <span className="text-[0.7rem] font-bold text-slate-500 uppercase tracking-tight">Stage Output</span>
                 </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
