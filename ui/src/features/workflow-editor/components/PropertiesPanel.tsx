import type { DragEvent } from 'react';
import type { Node } from 'reactflow';
import { Settings, Rocket, Maximize2 } from 'lucide-react';

type PropertiesPanelProps = {
  selectedNode: Node | undefined;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
  onOpenSubFlowEditor: (pipelineId: string) => void;
  onSaveWorkflow: () => void;
};

export function PropertiesPanel({
  selectedNode,
  onDragOver,
  onDrop,
  onRename,
  onDelete,
  onOpenSubFlowEditor,
  onSaveWorkflow,
}: PropertiesPanelProps) {
  return (
    <aside
      className="flex w-[360px] shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {!selectedNode ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-slate-500">
          <Settings size={32} className="opacity-20" />
          <p className="text-center text-sm">Select a node to configure</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 p-6 pb-8 pt-8">
          <div className="border-b border-slate-100 pb-5">
            <div className="mb-1 text-[0.6rem] font-extrabold text-primary">
              {String(selectedNode.type ?? '').toUpperCase()}
            </div>
            <h2 className="m-0 text-xl font-extrabold text-slate-900">{String(selectedNode.data.label)}</h2>
          </div>

          {selectedNode.type === 'input' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Source Name</label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={String(selectedNode.data.label ?? '')}
                  onChange={(e) => onRename(selectedNode.id, e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Data Type</label>
                <select
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={selectedNode.data.output_types?.[0] || 'raw_input'}
                  onChange={(e) =>
                    (selectedNode.data.onTypeChange as ((id: string, t: string) => void) | undefined)?.(
                      selectedNode.id,
                      e.target.value,
                    )
                  }
                >
                  {['raw_input', 'domain', 'url', 'ip', 'email'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  className={`flex-1 rounded-md border-0 px-2 py-2 text-[0.75rem] font-semibold transition-all ${
                    !selectedNode.data.mode || selectedNode.data.mode === 'text'
                      ? 'bg-white text-primary shadow-sm'
                      : 'cursor-pointer bg-transparent text-slate-500'
                  }`}
                  onClick={() =>
                    (selectedNode.data.onModeChange as ((id: string, m: 'text' | 'file') => void) | undefined)?.(
                      selectedNode.id,
                      'text',
                    )
                  }
                >
                  Manual Entry
                </button>
                <button
                  type="button"
                  className={`flex-1 rounded-md border-0 px-2 py-2 text-[0.75rem] font-semibold transition-all ${
                    selectedNode.data.mode === 'file'
                      ? 'bg-white text-primary shadow-sm'
                      : 'cursor-pointer bg-transparent text-slate-500'
                  }`}
                  onClick={() =>
                    (selectedNode.data.onModeChange as ((id: string, m: 'text' | 'file') => void) | undefined)?.(
                      selectedNode.id,
                      'file',
                    )
                  }
                >
                  File Upload
                </button>
              </div>

              {!selectedNode.data.mode || selectedNode.data.mode === 'text' ? (
                <div className="flex flex-col gap-2">
                  <label className="text-[0.75rem] font-bold uppercase text-slate-500">IPs / Domains</label>
                  <textarea
                    className="min-h-[200px] w-full resize-y rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 font-mono text-[0.8rem] leading-relaxed text-slate-900"
                    style={{ fontFamily: 'var(--font-family-mono-flow)' }}
                    placeholder="Enter targets one per line..."
                    value={String(selectedNode.data.inputValue ?? '')}
                    onChange={(e) =>
                      (selectedNode.data.onInputChange as ((id: string, v: string) => void) | undefined)?.(
                        selectedNode.id,
                        e.target.value,
                      )
                    }
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-8">
                  <p className="m-0 text-center text-[0.8rem] text-slate-500">
                    {selectedNode.data.fileName || 'Drag & drop or browse'}
                  </p>
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                    onClick={() => (window as unknown as { triggerFileUpload?: (id: string) => void }).triggerFileUpload?.(selectedNode.id)}
                  >
                    Browse Source
                  </button>
                </div>
              )}
            </div>
          )}

          {selectedNode.type === 'pipeline' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Pipeline ID</label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={selectedNode.id}
                  onChange={(e) =>
                    (selectedNode.data.onUpdateId as ((old: string, next: string) => void) | undefined)?.(
                      selectedNode.id,
                      e.target.value,
                    )
                  }
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Stage Name</label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={String(selectedNode.data.label ?? '')}
                  onChange={(e) => onRename(selectedNode.id, e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Pipeline Type</label>
                <select
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={selectedNode.data.type || 'pipeline'}
                  onChange={(e) =>
                    (selectedNode.data.onUpdateType as ((id: string, t: string) => void) | undefined)?.(
                      selectedNode.id,
                      e.target.value,
                    )
                  }
                >
                  <option value="pipeline">Standard Pipeline</option>
                  <option value="pre_processor_pipeline">Pre-Processor Pipeline</option>
                  <option value="post_processor_pipeline">Post-Processor Pipeline</option>
                </select>
              </div>

              <div className="mt-6 flex flex-col items-center gap-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-10 text-center">
                <Rocket size={40} className="text-slate-300 opacity-50" />
                <div className="space-y-2">
                  <h3 className="m-0 text-sm font-bold text-slate-800">Visual Pipeline Editor</h3>
                  <p className="m-0 text-xs leading-relaxed text-slate-400">
                    Tool sequences and data flow are now managed exclusively via the visual sequencer.
                  </p>
                </div>
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border-0 bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl active:translate-y-0"
                  onClick={() => onOpenSubFlowEditor(selectedNode.id)}
                >
                  <Maximize2 size={18} />
                  <span>Launch Visual Editor</span>
                </button>
              </div>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-3 border-t border-slate-100 pt-8">
            <button
              type="button"
              className="w-full cursor-pointer rounded-lg border-0 bg-slate-100 py-3 text-[0.85rem] font-bold tracking-wide text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
              onClick={onSaveWorkflow}
            >
              SAVE
            </button>
            <button
              type="button"
              className="w-full cursor-pointer rounded-lg border border-red-100 bg-transparent py-2 text-[0.75rem] font-semibold text-red-500 transition-colors hover:bg-red-50"
              onClick={() => onDelete(selectedNode.id)}
            >
              Delete {selectedNode.type}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
