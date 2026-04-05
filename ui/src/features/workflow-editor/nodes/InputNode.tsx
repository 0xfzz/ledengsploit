import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Database } from 'lucide-react';

export function InputNode({ data, selected }: NodeProps) {
  const label = String(data.label ?? 'Input');
  const declared = (data.output_types as string[] | undefined)?.filter(Boolean) ?? [];
  const outTypes = declared.length > 0 ? declared : ['raw_input'];

  return (
    <div
      className={`w-[260px] rounded-xl border-2 bg-white p-4 shadow-sm transition-[border-color,box-shadow] ${
        selected ? 'border-emerald-600 shadow-md' : 'border-slate-200'
      }`}
    >
      <div
        className={`mb-3 flex items-center gap-2.5 text-[0.95rem] font-bold ${
          selected ? 'text-emerald-700' : 'text-slate-900'
        }`}
      >
        <Database size={14} className="text-emerald-600" />
        <span>{label}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <div
          className="max-w-full rounded border border-emerald-100 bg-emerald-50 px-2 py-1 text-[0.6rem] font-bold uppercase leading-snug tracking-wide text-emerald-900"
          title="Data this source sends into the pipeline"
        >
          <span className="text-emerald-600/80">in</span> —{' '}
          <span className="mx-0.5 text-emerald-200">→</span>{' '}
          <span className="text-emerald-600/80">out</span> {outTypes.join(', ')}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className={`rf-handle-v2 ${selected ? 'rf-handle-v2-input-selected' : ''}`}
      />
    </div>
  );
}
