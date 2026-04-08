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
      className="flex w-[380px] flex-col p-0"
      style={{ background: 'var(--color-surface-container-low)' }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <header
        className="flex h-16 shrink-0 items-center justify-between px-7"
        style={{
          background: 'var(--color-surface-container-lowest)',
          borderBottom: '1.5px solid rgba(194, 198, 214, 0.18)',
        }}
      >
        <h2 className="text-[11px] font-semibold uppercase text-slate-400">
          Node Properties
        </h2>
        <Info size={16} strokeWidth={1.5} className="text-slate-300 transition-colors hover:text-[var(--color-primary)] cursor-help" />
      </header>

      <div className="flex flex-1 flex-col overflow-y-auto">
        {!selectedNode ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-10 py-20 text-center">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-2xl text-slate-300"
              style={{ background: 'var(--color-surface-container)' }}
            >
              <MousePointer2 size={32} strokeWidth={1.5} className="opacity-50" />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-slate-700 tracking-tight">No Node Selected</h3>
              <p className="text-xs leading-relaxed text-slate-400 font-medium max-w-[200px]">
                Select a node on the canvas to configure its parameters.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-7 p-7">
            {/* Node Header */}
            <div className="flex flex-col gap-5">
              <div
                className="flex flex-col gap-4 rounded-xl p-5"
                style={{ background: 'var(--color-surface-container-lowest)', border: '1.5px solid rgba(9, 105, 218, 0.15)' }}
              >
                <div
                  className="text-[9px] font-semibold uppercase"
                  style={{ color: 'var(--color-primary)' }}
                >
                  {String(selectedNode.type ?? '').toUpperCase()}
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: 'rgba(9, 105, 218, 0.06)' }}
                  >
                    <Settings size={16} strokeWidth={1.5} className="text-[var(--color-primary)]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 leading-tight tracking-tight">
                      {String(selectedNode.data.label ?? 'Unnamed')}
                    </h3>
                    <p className="text-[10px] font-medium text-slate-400 mt-0.5">
                      {selectedNode.id}
                    </p>
                  </div>
                </div>
              </div>

              {/* Input Node Props */}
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

                  <div
                    className="flex gap-1 rounded-lg p-1"
                    style={{ background: 'var(--color-surface-container)' }}
                  >
                    <button
                      type="button"
                      className={`flex-1 rounded-md border-0 px-2 py-2 text-xs font-semibold transition-all ${
                        !selectedNode.data.mode || selectedNode.data.mode === 'text'
                          ? 'text-[var(--color-primary)]'
                          : 'cursor-pointer bg-transparent text-slate-500'
                      }`}
                      style={
                        !selectedNode.data.mode || selectedNode.data.mode === 'text'
                          ? { background: 'var(--color-surface-container-lowest)', boxShadow: 'var(--shadow-ambient)' }
                          : {}
                      }
                      onClick={() => (selectedNode.data.onModeChange as any)?.(selectedNode.id, 'text')}
                    >
                      Raw Text
                    </button>
                    <button
                      type="button"
                      className={`flex-1 rounded-md border-0 px-2 py-2 text-xs font-semibold transition-all ${
                        selectedNode.data.mode === 'file'
                          ? 'text-[var(--color-primary)]'
                          : 'cursor-pointer bg-transparent text-slate-500'
                      }`}
                      style={
                        selectedNode.data.mode === 'file'
                          ? { background: 'var(--color-surface-container-lowest)', boxShadow: 'var(--shadow-ambient)' }
                          : {}
                      }
                      onClick={() => (selectedNode.data.onModeChange as any)?.(selectedNode.id, 'file')}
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
                            className="text-[var(--color-primary)] hover:bg-[rgba(9,105,218,0.05)] active:scale-100"
                            onClick={() => onFetchInput(selectedNode.id)}
                          >
                            LOAD SAVED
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
                    <div
                      className="flex flex-col items-center gap-3 rounded-xl px-6 py-8"
                      style={{ background: 'var(--color-surface-container)', border: '1.5px dashed rgba(194,198,214,0.4)' }}
                    >
                      <p className="m-0 text-center text-xs text-slate-400 font-medium">
                        {selectedNode.data.fileName || 'Drag & drop or browse'}
                      </p>
                      <button
                        type="button"
                        className="cursor-pointer rounded-md px-4 py-2 text-xs font-semibold text-slate-600 transition-colors"
                        style={{
                          background: 'var(--color-surface-container-lowest)',
                          boxShadow: 'var(--shadow-ambient)',
                        }}
                        onClick={() => (window as any).triggerFileUpload?.(selectedNode.id)}
                      >
                        Browse Source
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Pipeline Node Props */}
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

                  <div
                    className="flex flex-col gap-3 rounded-xl p-5"
                    style={{ background: 'var(--color-surface-container)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Sequence
                      </span>
                      <Badge variant="slate">
                        {(selectedNode.data.tools as any[])?.length || 0} TOOLS
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full py-3"
                      onClick={() => onOpenSubFlowEditor(selectedNode.id)}
                    >
                      Open Visual Editor
                    </Button>
                  </div>
                </div>
              )}

              <div className="mt-2">
                <Button
                  variant="danger"
                  className="w-full py-3 font-semibold"
                  onClick={() => onDelete(selectedNode.id)}
                >
                  {selectedNode.type === 'input' ? 'Delete Source' : 'Delete Stage'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
