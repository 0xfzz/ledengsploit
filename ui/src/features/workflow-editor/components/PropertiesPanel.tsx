import type { Node } from 'reactflow';
import { Settings, Database, Layers, Terminal } from 'lucide-react';

type PropertiesPanelProps = {
  selectedNode: Node | undefined;
  onDragOver: (event: React.DragEvent) => void;
  onDrop: (event: React.DragEvent) => void;
  onRename: (id: string, newLabel: string) => void;
  onDelete: (id: string) => void;
  onOpenSubFlowEditor: (pipelineId: string) => void;
  onSaveWorkflow: () => void;
  onFetchInput?: (id: string) => Promise<void>;
  createdAt?: number | null;
  updatedAt?: number | null;
};

export function PropertiesPanel({
  selectedNode,
  onDragOver,
  onDrop,
  onRename,
  onDelete,
  onOpenSubFlowEditor,
  onFetchInput,
  createdAt,
  updatedAt,
}: PropertiesPanelProps) {
  return (
    <aside
      className="flex w-[380px] flex-col border-l border-slate-200 bg-white shadow-xl"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="flex flex-col gap-6 p-6 pb-8 pt-8">
        {(createdAt || updatedAt) && (
          <div className="flex flex-col gap-1 border-b border-slate-100 pb-3">
             {createdAt && (
               <div className="flex justify-between text-[0.6rem] text-slate-400">
                 <span className="font-bold uppercase opacity-60">Created</span>
                 <span>{new Date(createdAt * 1000).toLocaleString()}</span>
               </div>
             )}
             {updatedAt && (
               <div className="flex justify-between text-[0.6rem] text-slate-400">
                 <span className="font-bold uppercase opacity-60">Updated</span>
                 <span>{new Date(updatedAt * 1000).toLocaleString()}</span>
               </div>
             )}
          </div>
        )}

        {!selectedNode ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-slate-500">
            <Settings size={32} className="opacity-20" />
            <p className="text-center text-sm">Select a node to configure</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="border-b border-slate-100 pb-5">
              <div className="mb-1 text-[0.6rem] font-extrabold text-primary">
                {String(selectedNode.type ?? '').toUpperCase()}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5 text-primary">
                  {selectedNode.type === 'input' ? <Database size={20} /> : 
                   selectedNode.data.type?.includes('pre') ? <Layers size={20} /> : <Terminal size={20} />}
                </div>
                <div>
                  <h3 className="text-[1.1rem] font-bold text-slate-900 leading-tight">
                    {String(selectedNode.data.label ?? 'Unnamed')}
                  </h3>
                  <p className="text-[0.7rem] font-medium text-slate-400 uppercase tracking-widest mt-0.5">
                    ID: {selectedNode.id}
                  </p>
                </div>
              </div>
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
                    Raw Text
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
                    Input File
                  </button>
                </div>

                {!selectedNode.data.mode || selectedNode.data.mode === 'text' ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[0.75rem] font-bold uppercase text-slate-500">IPs / Domains</label>
                      {onFetchInput && (
                        <button
                          className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-[0.65rem] font-bold text-primary transition-colors hover:bg-primary/20"
                          onClick={() => onFetchInput(selectedNode.id)}
                        >
                          <span>↓</span>
                          LOAD SAVED TARGETS
                        </button>
                      )}
                    </div>
                    <textarea
                      className="min-h-[200px] w-full resize-y rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 font-mono text-[0.8rem] leading-relaxed text-slate-900"
                      style={{ fontFamily: 'var(--font-family-mono-flow)' }}
                      placeholder="Enter targets one per line, or click 'Load Saved Targets' above..."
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
                  <label className="text-[0.75rem] font-bold uppercase text-slate-500">Stage Name</label>
                  <input
                    className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                    value={String(selectedNode.data.label ?? '')}
                    onChange={(e) => onRename(selectedNode.id, e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-[0.7rem] font-bold uppercase text-slate-400">Sequence</div>
                    <div className="text-[0.75rem] font-bold text-slate-600">
                      {(selectedNode.data.tools as any[])?.length || 0} Tools
                    </div>
                  </div>
                  <button
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white border border-slate-200 py-3 text-[0.85rem] font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:border-slate-300"
                    onClick={() => onOpenSubFlowEditor(selectedNode.id)}
                  >
                    Open Visual Editor
                  </button>
                </div>
              </div>
            )}

            <div className="mt-auto border-t border-slate-100 pt-6">
              <button
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-red-50 py-3 text-[0.85rem] font-bold text-red-600 transition-all hover:bg-red-100"
                onClick={() => onDelete(selectedNode.id)}
              >
                Delete Stage
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
