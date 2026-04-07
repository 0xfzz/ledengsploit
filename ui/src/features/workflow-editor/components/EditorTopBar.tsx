import { ChevronRight, Activity, Rocket } from 'lucide-react';
import { IconMap } from '../nodes/IconMap';

type EditorTopBarProps = {
  workflowName: string;
  onSave: () => void;
  onRun: () => void;
  isRunning: boolean;
  hasUnsavedChanges?: boolean;
};

export function EditorTopBar({ 
  workflowName, 
  onSave, 
  onRun, 
  isRunning,
  hasUnsavedChanges = false 
}: EditorTopBarProps) {
  return (
    <header className="z-[100] flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-2 text-[1.1rem] tracking-tight">
          <img src="/logo.png" alt="ledengsploit logo" className="h-8 w-8" />
          <span className="font-extrabold text-black">ledengsploit</span>
        </div>
        <div className="flex items-center gap-2 text-[0.85rem] text-slate-500">
          <span>Workflows</span>
          <ChevronRight size={14} />
          <span className="font-semibold text-slate-900">{workflowName}</span>
        </div>
      </div>

      <div className="flex items-center gap-6">
        {hasUnsavedChanges && (
          <div className="flex items-center gap-2 animate-pulse">
            <div className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-[0.75rem] font-medium uppercase tracking-wider text-amber-600">
              Unsaved Changes
            </span>
          </div>
        )}
        
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-[0.85rem] font-medium text-slate-700 transition-all hover:bg-slate-50 hover:text-slate-900 active:scale-95"
            onClick={onSave}
          >
            Save Workflow
          </button>
          <button
            type="button"
            className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-primary px-5 py-2.5 text-[0.85rem] font-semibold text-white transition-all hover:bg-primary-hover active:scale-95 disabled:opacity-70"
            onClick={onRun}
            disabled={isRunning}
          >
            {isRunning ? (
              <Activity size={16} className="animate-spin" />
            ) : (
              <Rocket size={16} fill="white" />
            )}
            {isRunning ? 'RUNNING...' : 'Execute Run'}
          </button>
          <div className="ml-2 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 shadow-sm transition-transform hover:scale-105">
            <IconMap name="user" size={18} />
          </div>
        </div>
      </div>
    </header>
  );
}
