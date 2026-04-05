import type { Connection, Edge, Node, NodeTypes, OnEdgesChange, OnNodesChange } from 'reactflow';
import ReactFlow, { addEdge, Background, Controls, BackgroundVariant } from 'reactflow';
import type { Dispatch, SetStateAction } from 'react';
import { X } from 'lucide-react';
import { IconMap } from '../nodes/IconMap';
import { availableToolsBackup } from '../constants';

type ToolRow = {
  id: string;
  name: string;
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
  if (!activeSubFlowId) return null;

  const tools = availableTools.length > 0 ? availableTools : availableToolsBackup;
  const editingLabel = workflowNodes.find((n) => n.id === activeSubFlowId)?.data.label;

  return (
    <div className="overlay-fade-in fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/70 p-10 backdrop-blur-md">
      <div className="flex h-[85vh] w-[90vw] max-w-[1400px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-6">
          <div className="flex items-center gap-3">
            <span className="rounded bg-success px-2 py-0.5 text-[0.65rem] font-extrabold uppercase text-white">
              SEQUENCER
            </span>
            <span className="text-[0.95rem] font-semibold text-slate-900">
              Editing: {String(editingLabel ?? '')}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="cursor-pointer rounded-lg border-0 bg-transparent px-3 py-2 text-[0.85rem] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="cursor-pointer rounded-lg border-0 bg-primary px-5 py-2.5 text-[0.85rem] font-semibold text-white transition-colors hover:bg-primary-hover"
              onClick={onSave}
            >
              Apply Changes
            </button>
            <div className="mx-2 h-6 w-px bg-slate-200" />
            <button
              type="button"
              className="flex cursor-pointer items-center justify-center rounded p-1 text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-500"
              onClick={onClose}
            >
              <X size={20} color="#1e293b" />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="w-[260px] shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-100 p-4">
            <div className="text-[0.65rem] font-extrabold tracking-wider text-slate-400">AVAILABLE TOOLS</div>
            <div className="mt-3 flex flex-col gap-2">
              {tools.map((tool) => (
                <div
                  key={tool.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[0.85rem] text-slate-900 transition-all hover:translate-x-1 hover:border-blue-500 hover:bg-slate-50"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      (e.currentTarget as HTMLDivElement).click();
                    }
                  }}
                  onClick={() => {
                    const newNodeId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    setSubNodes((nds) => [
                      ...nds,
                      {
                        id: newNodeId,
                        type: 'tool',
                        position: { x: 250, y: nds.length * 80 + 50 },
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
                  }}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex items-center gap-2.5">
                      <IconMap name={tool.iconName} size={14} />
                      <span className="font-medium">{tool.name}</span>
                    </div>
                    <div className="pl-[30px] text-[0.65rem] leading-snug text-slate-500">
                      <span className="text-slate-400">in</span>{' '}
                      {tool.input_types?.length ? tool.input_types.join(', ') : '—'}
                      <span className="mx-1 text-slate-300">→</span>
                      <span className="text-slate-400">out</span>{' '}
                      {tool.output_types?.length ? tool.output_types.join(', ') : '—'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <div className="relative min-h-0 min-w-0 flex-1 bg-slate-50">
            <ReactFlow
              nodes={subNodes}
              edges={subEdges}
              onNodesChange={onSubNodesChange}
              onEdgesChange={onSubEdgesChange}
              nodeTypes={nodeTypes}
              onConnect={(params: Connection) => setSubEdges((eds) => addEdge(params, eds))}
              isValidConnection={(connection) => {
                const sourceNode = subNodes.find((n) => n.id === connection.source);
                const targetNode = subNodes.find((n) => n.id === connection.target);
                if (!sourceNode || !targetNode) return true;

                const outputs = (sourceNode.data.output_types as string[] | undefined) || [];
                const inputs = (targetNode.data.input_types as string[] | undefined) || [];

                if (inputs.includes('*')) return true;
                if (outputs.length === 0 || inputs.length === 0) return true;

                return outputs.some(
                  (ot: string) =>
                    inputs.includes(ot) || ot === 'any' || inputs.includes('any'),
                );
              }}
              fitView
            >
              <Background color="#cbd5e1" gap={20} variant={BackgroundVariant.Dots} />
              <Controls />
            </ReactFlow>
          </div>
        </div>
      </div>
    </div>
  );
}
