import { ChevronRight, Activity, Play, ArrowLeft } from 'lucide-react';

type EditorTopBarProps = {
  workflowName: string;
  onSave: () => void;
  onRun: () => void;
  onBack: () => void;
  isRunning: boolean;
  hasUnsavedChanges?: boolean;
};

export function EditorTopBar({ 
  workflowName, 
  onSave, 
  onRun, 
  onBack,
  isRunning,
  hasUnsavedChanges = false 
}: EditorTopBarProps) {
  return (
    <header className="z-[100] flex h-16 shrink-0 items-center justify-between border-b-2 border-slate-300 bg-white px-8">
      <div className="flex items-center gap-12">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="ledengsploit logo" className="h-9 w-9 object-contain" />
          <div className="flex flex-col">
            <span className="text-base font-extrabold text-primary lowercase">ledengsploit</span>
            <span className="text-xs font-bold text-slate-400 lowercase">orchestrate operations</span>
          </div>
        </div>

        <nav className="flex items-center gap-4 text-sm font-semibold">
          <button
            onClick={onBack}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-slate-500 transition-all hover:border-slate-400 hover:text-slate-800"
          >
            <ArrowLeft size={14} />
            Back
          </button>
          
          <div className="flex items-center gap-2.5 text-slate-400">
            <span className="hover:text-slate-600 cursor-pointer transition-colors" onClick={onBack}>Workflows</span>
            <ChevronRight size={14} className="opacity-40" />
            <span className="text-slate-900">{workflowName}</span>
          </div>
          
          {hasUnsavedChanges && (
            <div className="ml-4 flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase text-amber-600 border border-amber-100">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              Unsaved Changes
            </div>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent px-4 py-2 text-sm font-bold text-primary transition-all hover:bg-primary/5 rounded-lg active:scale-95"
            onClick={onSave}
          >
            Save Workflow
          </button>
          
          <button
            type="button"
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border-2 border-primary/60 bg-primary px-6 py-2.5 text-sm font-extrabold text-white transition-all hover:bg-primary-hover hover:translate-y-[-1px] active:translate-y-[0] active:scale-95 disabled:opacity-70 disabled:hover:translate-y-0"
            onClick={onRun}
            disabled={isRunning}
          >
            {isRunning ? (
              <Activity size={16} className="animate-spin" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {isRunning ? 'RUNNING...' : 'Execute Run'}
          </button>
        </div>
      </div>
    </header>
  );
}
