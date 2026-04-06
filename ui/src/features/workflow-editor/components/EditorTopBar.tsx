import { ChevronRight, Activity, Rocket } from 'lucide-react';
import { IconMap } from '../nodes/IconMap';

type EditorTopBarProps = {
  workflowName: string;
  onSave: () => void;
  onRun: () => void;
  isRunning: boolean;
};

export function EditorTopBar({ workflowName, onSave, onRun, isRunning }: EditorTopBarProps) {
  return (
    <header className="z-[100] flex h-16 shrink-0 items-center gap-8 border-b border-slate-200 bg-white px-6">
      <div className="flex items-center gap-2 text-[1.1rem] tracking-tight">
        <img src="/logo.png" alt="ledengsploit logo" className="h-8 w-8" />
        <span className="font-extrabold text-black">ledengsploit</span>
      </div>
      <div className="flex items-center gap-2 text-[0.85rem] text-slate-500">
        <span>Workflows</span>
        <ChevronRight size={14} />
        <span className="font-semibold text-slate-900">{workflowName}</span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <button
          type="button"
          className="cursor-pointer rounded-lg border-0 bg-transparent px-3 py-2 text-[0.85rem] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          onClick={onSave}
        >
          Save Draft
        </button>
        <button
          type="button"
          className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-primary px-5 py-2.5 text-[0.85rem] font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-70"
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
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100">
          <IconMap name="user" size={18} />
        </div>
      </div>
    </header>
  );
}
