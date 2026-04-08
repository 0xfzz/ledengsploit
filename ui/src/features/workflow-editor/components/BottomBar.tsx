import React from 'react';
import { Terminal, Activity, ShieldCheck, AlertCircle } from 'lucide-react';

interface BottomBarProps {
  isLogVisible: boolean;
  onToggleLogs: () => void;
  status: 'ready' | 'running' | 'error' | 'success';
  workflowName: string;
}

export function BottomBar({ 
  isLogVisible, 
  onToggleLogs, 
  status, 
  workflowName 
}: BottomBarProps) {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-slate-800 bg-slate-900 px-3 z-[60] select-none shadow-[0_-1px_3px_rgba(0,0,0,0.3)]">
      {/* Left: Interactive Controls */}
      <div className="flex h-full items-center">
        <button
          onClick={onToggleLogs}
          className={`flex h-full items-center gap-2 px-3 text-[11px] font-black uppercase tracking-wider transition-all border-0 ${
            isLogVisible 
              ? 'bg-slate-800 text-blue-400 shadow-inner' 
              : 'bg-transparent text-slate-500 hover:bg-slate-800/50 hover:text-slate-300'
          }`}
        >
          <Terminal size={14} className={isLogVisible ? 'animate-pulse' : ''} />
          Terminal
        </button>
      </div>

      {/* Right: Status Info */}
      <div className="flex h-full items-center gap-6 overflow-hidden">
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 truncate max-w-[200px]">
          <span className="opacity-40 uppercase">WF:</span>
          <span className="text-slate-400 truncate">{workflowName}</span>
        </div>

        <div className="h-3 w-[1px] bg-slate-800" />

        <div className={`flex items-center gap-2 px-2 text-[11px] font-black uppercase tracking-widest ${
          status === 'running' ? 'text-blue-400' :
          status === 'error' ? 'text-red-400' :
          status === 'success' ? 'text-emerald-400' :
          'text-slate-500'
        }`}>
          {status === 'running' && <Activity size={14} className="animate-spin-slow" />}
          {status === 'success' && <ShieldCheck size={14} />}
          {status === 'error' && <AlertCircle size={14} />}
          {status === 'ready' && <div className="h-1.5 w-1.5 rounded-full bg-slate-600" />}
          {status.toUpperCase()}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 3s linear infinite;
        }
      `}} />
    </footer>
  );
}
