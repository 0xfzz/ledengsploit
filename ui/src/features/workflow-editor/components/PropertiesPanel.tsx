import type { Node } from 'reactflow';
import { Info, MousePointer2, Settings } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { Label } from '../../../components/ui/Label';
import { Input } from '../../../components/ui/Input';
import { TextArea } from '../../../components/ui/TextArea';

type PropertiesPanelProps = {
  selectedNode: Node | undefined;
  onDragOver: (event: React.DragEvent) => void;
  onDrop: (event: React.DragEvent) => void;
  onRename: (id: string, newLabel: string) => void;
  onDelete: (id: string) => void;
  onOpenSubFlowEditor: (pipelineId: string) => void;
  onFetchInput?: (id: string) => Promise<void>;
};

export function PropertiesPanel({
  selectedNode,
  onDragOver,
  onDrop,
  onRename,
  onDelete,
  onOpenSubFlowEditor,
  onFetchInput,
}: PropertiesPanelProps) {
  return (
    <aside
      className="flex w-[400px] flex-col border-l-2 border-slate-300 bg-[#f8fafc]/50 p-0"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 bg-white px-8">
        <h2 className="text-sm font-extrabold text-slate-800">Node Properties</h2>
        <Info size={18} className="text-slate-300 transition-colors hover:text-primary cursor-help" />
      </header>
      
      <div className="flex flex-1 flex-col overflow-y-auto">
        {!selectedNode ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-10 py-20 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-100/50 text-slate-300">
               <MousePointer2 size={36} className="opacity-40" />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-base font-bold text-slate-800">No Node Selected</h3>
              <p className="text-sm leading-relaxed text-slate-400 font-medium">
                Select a node in the workflow editor to view and configure its specific parameters.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-8 p-8">
            <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-6">
                <div className="border-b border-slate-100 pb-5">
                <div className="mb-1 text-xs font-extrabold text-primary">
                    {String(selectedNode.type ?? '').toUpperCase()}
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5 text-primary">
                    <Settings size={20} />
                    </div>
                    <div>
                    <h3 className="text-base font-bold text-slate-900 leading-tight">
                        {String(selectedNode.data.label ?? 'Unnamed')}
                    </h3>
                    <p className="text-xs font-medium text-slate-400 uppercase mt-0.5">
                        ID: {selectedNode.id}
                    </p>
                    </div>
                </div>
                </div>

                {selectedNode.type === 'input' && (
                <div className="flex flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                    <Label htmlFor="node-label">Display Name</Label>
                    <Input
                        id="node-label"
                        value={String(selectedNode.data.label ?? '')}
                        onChange={(e) => onRename(selectedNode.id, e.target.value)}
                    />
                    </div>

                    <div className="flex gap-1 rounded-lg bg-slate-100/50 p-1">
                    <button
                        type="button"
                        className={`flex-1 rounded-md border-0 px-2 py-2 text-xs font-bold transition-all ${
                        !selectedNode.data.mode || selectedNode.data.mode === 'text'
                            ? 'bg-white text-primary border border-slate-100'
                            : 'cursor-pointer bg-transparent text-slate-500'
                        }`}
                        onClick={() =>
                        (selectedNode.data.onModeChange as any)?.(selectedNode.id, 'text')
                        }
                    >
                        Raw Text
                    </button>
                    <button
                        type="button"
                        className={`flex-1 rounded-md border-0 px-2 py-2 text-xs font-bold transition-all ${
                        selectedNode.data.mode === 'file'
                            ? 'bg-white text-primary border border-slate-100'
                            : 'cursor-pointer bg-transparent text-slate-500'
                        }`}
                        onClick={() =>
                        (selectedNode.data.onModeChange as any)?.(selectedNode.id, 'file')
                        }
                    >
                        Input File
                    </button>
                    </div>

                    {!selectedNode.data.mode || selectedNode.data.mode === 'text' ? (
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                        <Label htmlFor="node-raw-text">Raw Text Targets</Label>
                        {onFetchInput && (
                            <Button
                            variant="ghost"
                            size="sm"
                            className="bg-primary/5 text-primary hover:bg-primary/10 border-0 active:scale-100"
                            onClick={() => onFetchInput(selectedNode.id)}
                            >
                            LOAD SAVED TARGETS
                            </Button>
                        )}
                        </div>
                        <TextArea
                            id="node-raw-text"
                            className="min-h-[200px] font-mono"
                            placeholder="Enter targets one per line..."
                            value={String(selectedNode.data.inputValue ?? '')}
                            onChange={(e) =>
                                (selectedNode.data.onInputChange as any)?.(selectedNode.id, e.target.value)
                            }
                        />
                    </div>
                    ) : (
                    <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-white px-6 py-8">
                        <p className="m-0 text-center text-sm text-slate-500">
                        {selectedNode.data.fileName || 'Drag & drop or browse'}
                        </p>
                        <button
                        type="button"
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                        onClick={() => (window as any).triggerFileUpload?.(selectedNode.id)}
                        >
                        Browse Source
                        </button>
                    </div>
                    )}
                </div>
                )}

                {selectedNode.type === 'pipeline' && (
                <div className="flex flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                    <Label htmlFor="stage-name">Stage Name</Label>
                    <Input
                        id="stage-name"
                        value={String(selectedNode.data.label ?? '')}
                        onChange={(e) => onRename(selectedNode.id, e.target.value)}
                    />
                    </div>

                    <div className="flex flex-col gap-3 rounded-xl bg-slate-100/30 p-5 border border-slate-200/50">
                    <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold uppercase text-slate-400">Sequence</div>
                        <Badge variant="slate">
                          {(selectedNode.data.tools as any[])?.length || 0} TOOLS
                        </Badge>
                    </div>
                    <Button
                        variant="outline"
                        className="w-full py-3.5"
                        onClick={() => onOpenSubFlowEditor(selectedNode.id)}
                    >
                        Open Visual Editor
                    </Button>
                    </div>
                </div>
                )}

                 <div className="mt-4 border-t border-slate-100 pt-10">
                 <Button
                    variant="danger"
                    className="w-full py-3.5 font-extrabold"
                    onClick={() => onDelete(selectedNode.id)}
                 >
                    {selectedNode.type === 'input' ? 'Delete Source' : 'Delete Stage'}
                 </Button>
                 </div>
            </div>
          </div>
          </div>
        )}
      </div>
    </aside>
  );
}
