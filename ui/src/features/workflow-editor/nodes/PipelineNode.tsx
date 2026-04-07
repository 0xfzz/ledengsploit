import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Layers, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export function PipelineNode({ data, selected }: NodeProps) {
  const typeStyle = useMemo(() => {
    switch (data.type) {
      case 'pre_processor_pipeline':
        return {
          border: selected ? 'border-emerald-500 shadow-md shadow-emerald-500/20' : 'border-emerald-200',
          icon: 'text-emerald-500',
          text: selected ? 'text-emerald-600' : 'text-slate-900',
          badge: 'bg-emerald-50 text-emerald-700'
        };
      case 'post_processor_pipeline':
        return {
          border: selected ? 'border-indigo-500 shadow-md shadow-indigo-500/20' : 'border-indigo-200',
          icon: 'text-indigo-500',
          text: selected ? 'text-indigo-600' : 'text-slate-900',
          badge: 'bg-indigo-50 text-indigo-700'
        };
      default:
        return {
          border: selected ? 'border-primary shadow-md shadow-primary/20' : 'border-slate-200',
          icon: 'text-primary',
          text: selected ? 'text-primary' : 'text-slate-900',
          badge: 'bg-slate-100 text-slate-600'
        };
    }
  }, [data.type, selected]);

  const statusInfo = useMemo(() => {
    switch (data.status) {
      case 'running':
        return { icon: <Loader2 size={12} className="animate-spin text-white" />, color: 'bg-blue-500', label: 'RUNNING' };
      case 'success':
        return { icon: <CheckCircle2 size={12} className="text-white" />, color: 'bg-emerald-500', label: 'SUCCESS' };
      case 'error':
        return { icon: <AlertCircle size={12} className="text-white" />, color: 'bg-red-500', label: 'ERROR' };
      default:
        return null;
    }
  }, [data.status]);

  return (
    <div className="relative">
      {/* Node Content */}
      <div
        className={`w-[260px] rounded-xl border-2 bg-white p-4 shadow-sm transition-all duration-300 
          ${typeStyle.border} 
          ${data.status === 'running' ? 'node-running' : ''} 
          ${data.status === 'error' ? 'node-error' : ''}
        `}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className={`flex items-center gap-2.5 text-[0.95rem] font-bold ${typeStyle.text}`}>
            <Layers size={14} className={typeStyle.icon} />
            <span>{String(data.label)}</span>
          </div>
          
          {/* Status Badge */}
          {statusInfo && (
            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${statusInfo.color} text-white shadow-sm`}>
              {statusInfo.icon}
              <span className="text-[10px] font-black tracking-tighter">{statusInfo.label}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <div
            className={`max-w-full rounded px-2 py-1 text-[0.6rem] font-bold uppercase leading-snug tracking-wide ${typeStyle.badge}`}
            title="Pipeline input / output types (from tools in this stage)"
          >
            <span className="opacity-60 font-black">IN</span>{' '}
            {(data.input_types as string[] | undefined)?.length
              ? (data.input_types as string[]).join(', ').toUpperCase()
              : '—'}
            <span className="mx-1 opacity-40 font-bold text-slate-300">→</span>
            <span className="opacity-60 font-black">OUT</span>{' '}
            {(data.output_types as string[] | undefined)?.length
              ? (data.output_types as string[]).join(', ').toUpperCase()
              : '—'}
          </div>
        </div>

        <Handle
          type="target"
          position={Position.Left}
          className={`rf-handle-v2 ${selected ? 'rf-handle-v2-selected' : ''}`}
        />
        {data.type !== 'post_processor_pipeline' && (
          <Handle
            type="source"
            position={Position.Right}
            className={`rf-handle-v2 ${selected ? 'rf-handle-v2-selected' : ''}`}
          />
        )}
      </div>
    </div>
  );
}

