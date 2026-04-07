import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Database, FileText, Upload } from 'lucide-react';

export function InputNode({ data, selected }: NodeProps) {
  const label = String(data.label ?? 'Input Source');
  const mode = (data.mode as 'text' | 'file') || 'text';

  const typeStyle = useMemo(() => ({
    border: selected ? 'border-primary shadow-md shadow-primary/20' : 'border-slate-200',
    icon: 'text-primary',
    text: selected ? 'text-primary' : 'text-slate-900',
    badge: 'bg-slate-100 text-slate-400'
  }), [selected]);

  return (
    <div className="relative">
      <div
        className={`w-[260px] rounded-xl border-2 bg-white p-4 shadow-sm transition-all duration-300 ${typeStyle.border}`}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database size={14} className={typeStyle.icon} />
            <span className={`truncate max-w-[140px] text-[0.95rem] font-bold ${typeStyle.text}`}>{label}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-md bg-slate-50 px-2 py-1 text-slate-500 border border-slate-100">
            {mode === 'text' ? <FileText size={10} /> : <Upload size={10} />}
            <span className="text-[9px] font-black tracking-tight uppercase">{mode === 'text' ? 'Text' : 'File'}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <div
            className={`max-w-full rounded px-2 py-1 text-[0.6rem] font-bold uppercase leading-snug tracking-wide ${typeStyle.badge}`}
          >
            <span className="opacity-60 font-black">OUT</span>{' '}
            {(data.output_types as string[] | undefined)?.length
              ? (data.output_types as string[]).join(', ').toUpperCase()
              : 'RAW_INPUT'}
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className={`rf-handle-v2 ${selected ? 'rf-handle-v2-selected' : ''}`}
        />
      </div>
    </div>
  );
}
