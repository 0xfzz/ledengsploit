import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Zap, Monitor, Layers, Activity } from 'lucide-react';

export function MonitorNode({ data }: NodeProps) {
  const activeThreads = data.activeThreads || 0;

  const typeStyle = useMemo(() => {
    switch (data.type) {
      case 'pre_processor_pipeline':
        return { accentColor: '#6366f1', icon: <Zap size={14} className="text-indigo-500" /> };
      case 'post_processor_pipeline':
        return { accentColor: '#a855f7', icon: <Layers size={14} className="text-purple-500" /> };
      default:
        return { accentColor: '#0969da', icon: <Monitor size={14} className="text-blue-500" /> };
    }
  }, [data.type]);

  return (
    <div className="relative group">
      <div
        className={`w-[260px] rounded-xl bg-white pb-4 shadow-sm transition-all duration-300 ${activeThreads > 0 ? 'ring-2 ring-indigo-500/20' : ''}`}
        style={{ border: `1.5px solid ${typeStyle.accentColor}33` }}
      >
        <div className="px-5 pt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-slate-50 rounded-lg">{typeStyle.icon}</div>
              <h3 className="text-xs font-bold text-slate-800 truncate max-w-[120px]">
                {data.label}
              </h3>
            </div>
            {activeThreads > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-indigo-50 rounded-full animate-pulse border border-indigo-100">
                <Activity size={10} className="text-indigo-600" />
                <span className="text-[9px] font-black text-indigo-700">{activeThreads}x</span>
              </div>
            )}
          </div>

          <div className={`p-3 rounded-lg border flex flex-col items-center gap-1 transition-colors ${activeThreads > 0 ? 'bg-indigo-50/50 border-indigo-100' : 'bg-slate-50 border-slate-100'}`}>
              <div className="flex items-center gap-2 mb-1">
                  <Activity size={12} className={activeThreads > 0 ? 'text-indigo-500' : 'text-slate-400'} />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Active Threads</span>
              </div>
              <span className={`text-xl font-black ${activeThreads > 0 ? 'text-indigo-600' : 'text-slate-400'}`}>
                  {activeThreads}
              </span>
          </div>
        </div>

        <Handle type="target" position={Position.Left} className="opacity-0" />
        <Handle type="source" position={Position.Right} className="opacity-0" />
      </div>
    </div>
  );
}
