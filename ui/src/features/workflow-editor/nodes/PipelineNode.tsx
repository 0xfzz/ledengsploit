import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Zap, Monitor, Layers, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export function PipelineNode({ data, selected }: NodeProps) {
  const typeStyle = useMemo(() => {
    switch (data.type) {
      case 'pre_processor_pipeline':
        return {
          accent: 'bg-indigo-500',
          icon: <Zap size={16} className="text-indigo-500" />,
          label: 'Pre-Processor',
          border: selected ? 'border-2 border-indigo-500' : 'border-2 border-slate-200'
        };
      case 'post_processor_pipeline':
        return {
          accent: 'bg-purple-500',
          icon: <Layers size={16} className="text-purple-500" />,
          label: 'Post-Processor',
          border: selected ? 'border-2 border-purple-500' : 'border-2 border-slate-200'
        };
      default:
        return {
          accent: 'bg-blue-500',
          icon: <Monitor size={16} className="text-blue-500" />,
          label: 'Standard Stage',
          border: selected ? 'border-2 border-blue-500' : 'border-2 border-slate-200'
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
    <div className="relative group">
      <div
        className={`w-[260px] rounded-xl border-2 bg-white pb-5 overflow-hidden transition-all duration-300 ${typeStyle.border}
          ${data.status === 'running' ? 'node-running' : ''} 
          ${data.status === 'error' ? 'node-error' : ''}
        `}
      >
        {/* Accent Top Border Integrated */}
        <div className={`h-[6px] w-full mb-5 ${typeStyle.accent}`} />
        
        <div className="px-6">
          <div className="mb-6 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {typeStyle.icon}
                <span className="text-xs font-bold uppercase text-[#94a3b8]">
                  {typeStyle.label}
                </span>
              </div>
              {statusInfo && (
                <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${statusInfo.color} text-white`}>
                  {statusInfo.icon}
                </div>
              )}
            </div>
            <h3 className="mt-1 truncate text-base font-bold text-slate-900">{String(data.label)}</h3>
          </div>

          <div className="flex items-center justify-between">
             <div className="flex items-center gap-2 pr-4">
                <span className="text-xs font-black text-slate-300 uppercase">In</span>
                <span className="text-xs font-bold text-slate-400 uppercase">
                  {data.input_types?.length > 0 ? data.input_types.join(', ') : 'Input'}
                </span>
             </div>

             <div className="flex items-center gap-2">
                {data.type !== 'post_processor_pipeline' && (
                  <>
                    <span className="text-xs font-black text-slate-300 uppercase">Out</span>
                    <span className="text-xs font-bold text-slate-400 uppercase">
                      {data.output_types?.length > 0 ? data.output_types.join(', ') : 'Input'}
                    </span>
                  </>
                )}
             </div>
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
