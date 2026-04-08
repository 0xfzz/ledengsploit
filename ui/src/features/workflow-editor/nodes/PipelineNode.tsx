import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Zap, Monitor, Layers, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export function PipelineNode({ data, selected }: NodeProps) {
  const typeStyle = useMemo(() => {
    switch (data.type) {
      case 'pre_processor_pipeline':
        return {
          accentColor: '#6366f1', // Indigo
          icon: <Zap size={14} strokeWidth={1.5} className="text-indigo-500" />,
          label: 'Pre-Processor',
          selectedOutline: '1.5px solid rgba(99, 102, 241, 0.35)',
        };
      case 'post_processor_pipeline':
        return {
          accentColor: '#a855f7', // Purple
          icon: <Layers size={14} strokeWidth={1.5} className="text-purple-500" />,
          label: 'Post-Processor',
          selectedOutline: '1.5px solid rgba(168, 85, 247, 0.35)',
        };
      default:
        return {
          accentColor: '#0969da', // Primary blue
          icon: <Monitor size={14} strokeWidth={1.5} className="text-[var(--color-primary)]" />,
          label: 'Standard Stage',
          selectedOutline: '1.5px solid rgba(9, 105, 218, 0.35)',
        };
    }
  }, [data.type, selected]);

  const statusInfo = useMemo(() => {
    switch (data.status) {
      case 'running':
        return { icon: <Loader2 size={10} className="animate-spin text-white" />, color: 'bg-blue-500', label: 'RUNNING' };
      case 'success':
        return { icon: <CheckCircle2 size={10} className="text-white" />, color: 'bg-emerald-500', label: 'SUCCESS' };
      case 'error':
        return { icon: <AlertCircle size={10} className="text-white" />, color: 'bg-red-500', label: 'ERROR' };
      default:
        return null;
    }
  }, [data.status]);

  return (
    <div className="relative group">
      <div
        className={`w-[256px] rounded-xl bg-[var(--color-surface-container-lowest)] pb-5 overflow-hidden transition-all duration-200
          ${data.status === 'running' ? 'node-running' : ''}
          ${data.status === 'error' ? 'node-error' : ''}
        `}
        style={{
          border: selected 
            ? `1.5px solid ${typeStyle.accentColor}` 
            : `1.5px solid ${typeStyle.accentColor}33`,
          outline: 'none',
        }}
      >
        <div className="px-5 pt-5">
          <div className="mb-5 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="flex h-4 w-4 items-center justify-center">
                  {typeStyle.icon}
                </div>
                <span
                  className="text-[9px] font-semibold uppercase text-slate-400 mt-[1px]"
                >
                  {typeStyle.label}
                </span>
              </div>
              {statusInfo && (
                <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md ${statusInfo.color}`}>
                  {statusInfo.icon}
                  <span className="text-[8px] font-semibold text-white">{statusInfo.label}</span>
                </div>
              )}
            </div>
            <h3 className="mt-1 truncate text-sm font-semibold text-[var(--color-on-surface)] tracking-tight">
              {String(data.label)}
            </h3>
          </div>

          <div
            className="flex items-center justify-between rounded-md px-3 py-1.5"
            style={{ background: 'var(--color-surface-container)' }}
          >
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-semibold uppercase text-slate-400">In</span>
              <span className="text-[10px] font-medium text-slate-500 uppercase tracking-tight">
                {data.input_types?.length > 0 ? data.input_types.join(', ') : 'any'}
              </span>
            </div>
            {data.type !== 'post_processor_pipeline' && (
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-semibold uppercase text-slate-400">Out</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-tight">
                  {data.output_types?.length > 0 ? data.output_types.join(', ') : 'any'}
                </span>
              </div>
            )}
          </div>
        </div>

        <Handle
          type="target"
          position={Position.Left}
          className={`rf-handle-v3 ${selected ? 'rf-handle-v3-selected' : ''}`}
        />
        {data.type !== 'post_processor_pipeline' && (
          <Handle
            type="source"
            position={Position.Right}
            className={`rf-handle-v3 ${selected ? 'rf-handle-v3-selected' : ''}`}
          />
        )}
      </div>
    </div>
  );
}
