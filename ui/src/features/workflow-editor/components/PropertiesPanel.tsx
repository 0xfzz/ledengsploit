import type { DragEvent } from 'react';
import type { Node } from 'reactflow';
import { Settings, ChevronRight, Trash2, Rocket, Plus, Maximize2 } from 'lucide-react';
import { IconMap } from '../nodes/IconMap';

type PropertiesPanelProps = {
  selectedNode: Node | undefined;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
  onAddToolToPipeline: (pipelineId: string, toolId: string) => void;
  onRemoveToolFromPipeline: (pipelineId: string, toolInternalId: string) => void;
  onMoveToolInPipeline: (pipelineId: string, toolInternalId: string, direction: 'up' | 'down') => void;
  onOpenSubFlowEditor: (pipelineId: string) => void;
  onSaveWorkflow: () => void;
};

export function PropertiesPanel({
  selectedNode,
  onDragOver,
  onDrop,
  onRename,
  onDelete,
  onAddToolToPipeline,
  onRemoveToolFromPipeline,
  onMoveToolInPipeline,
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
                <label className="text-[0.75rem] font-bold uppercase text-slate-500">Stage Name</label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900"
                  value={String(selectedNode.data.label ?? '')}
                  onChange={(e) => onRename(selectedNode.id, e.target.value)}
                />
              </div>

              <div className="mt-3 flex flex-col gap-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="m-0 text-[0.65rem] font-extrabold tracking-wider text-slate-400">
                    PIPELINE SEQUENCE
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="flex cursor-pointer items-center gap-1.5 rounded border-0 bg-[#1f6feb] px-2.5 py-1 text-[0.75rem] font-semibold text-white transition-all hover:bg-[#388bfd] hover:translate-y-[-1px]"
                      title="Open visual sequence editor"
                      onClick={() => onOpenSubFlowEditor(selectedNode.id)}
                    >
                      <Maximize2 size={13} />
                      <span>Visual Editor</span>
                    </button>
                    <button
                      type="button"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-0 bg-slate-100 text-slate-600 transition-all hover:scale-110 hover:bg-slate-200 hover:text-slate-900"
                      onClick={() => {
                        const toolId = prompt('Enter tool ID (e.g. recon.subfinder):');
                        if (toolId) onAddToolToPipeline(selectedNode.id, toolId);
                      }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
                <div className="relative flex flex-col pl-1">
                  {(
                    (selectedNode.data.tools as { id: string; icon: string; label: string }[] | undefined) ||
                    []
                  ).map((tool, index, arr) => (
                    <div key={tool.id} className="flex flex-col items-center">
                      <div className="flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 shadow-md transition-all hover:translate-y-[-2px] hover:border-sky-400">
                        <div className="flex items-center gap-3">
                          <IconMap name={tool.icon} color="#3fb1fe" />
                          <span
                            className="text-[0.8rem] font-medium text-slate-50"
                            style={{ fontFamily: 'var(--font-family-mono-flow)' }}
                          >
                            {tool.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            className="flex cursor-pointer items-center justify-center rounded border border-white/10 bg-white/5 p-1 text-slate-400 transition-all hover:border-sky-400 hover:bg-white/10 hover:text-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
                            disabled={index === 0}
                            onClick={() => onMoveToolInPipeline(selectedNode.id, tool.id, 'up')}
                          >
                            <ChevronRight size={14} style={{ transform: 'rotate(-90deg)' }} />
                          </button>
                          <button
                            type="button"
                            className="flex cursor-pointer items-center justify-center rounded border border-white/10 bg-white/5 p-1 text-slate-400 transition-all hover:border-sky-400 hover:bg-white/10 hover:text-sky-400 disabled:cursor-not-allowed disabled:opacity-30"
                            disabled={index === arr.length - 1}
                            onClick={() => onMoveToolInPipeline(selectedNode.id, tool.id, 'down')}
                          >
                            <ChevronRight size={14} style={{ transform: 'rotate(90deg)' }} />
                          </button>
                          <button
                            type="button"
                            className="cursor-pointer rounded p-1 text-slate-400 transition-all hover:bg-red-500/10 hover:text-red-500"
                            onClick={() => onRemoveToolFromPipeline(selectedNode.id, tool.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      {index < arr.length - 1 && (
                        <div className="relative flex h-[50px] w-0.5 justify-center">
                          <div className="h-full w-0.5 bg-sky-400/40" />
                          <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400 shadow-[0_0_10px_#3fb1fe]" />
                        </div>
                      )}
                    </div>
                  ))}

                  {(!selectedNode.data.tools || (selectedNode.data.tools as unknown[]).length === 0) && (
                    <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center text-slate-400">
                      <Rocket size={24} className="mb-2 opacity-20" />
                      <p className="m-0 text-[0.8rem] leading-relaxed">Drop tools here from library or sidebar</p>
                    </div>
                  )}
                </div>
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
