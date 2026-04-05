import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Layers } from 'lucide-react';

export function PipelineNode({ data, selected }: NodeProps) {
  return (
    <>
      <div
        className={`w-[260px] rounded-xl border-2 bg-white p-4 shadow-sm transition-[border-color,box-shadow] ${
          selected ? 'border-primary shadow-md' : 'border-slate-200'
        }`}
      >
        <div
          className={`mb-3 flex items-center gap-2.5 text-[0.95rem] font-bold ${
            selected ? 'text-primary' : 'text-slate-900'
          }`}
        >
          <Layers size={14} className="text-primary" />
          <span>{String(data.label)}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <div
            className="max-w-full rounded bg-slate-100 px-2 py-1 text-[0.6rem] font-bold uppercase leading-snug tracking-wide text-slate-600"
            title="Pipeline input / output types (from tools in this stage)"
          >
            <span className="text-slate-400">in</span>{' '}
            {(data.input_types as string[] | undefined)?.length
              ? (data.input_types as string[]).join(', ')
              : '—'}
            <span className="mx-1 text-slate-300">→</span>
            <span className="text-slate-400">out</span>{' '}
            {(data.output_types as string[] | undefined)?.length
              ? (data.output_types as string[]).join(', ')
              : '—'}
          </div>
        </div>
        <Handle
          type="target"
          position={Position.Left}
          className={`rf-handle-v2 ${selected ? 'rf-handle-v2-selected' : ''}`}
        />
        <Handle
          type="source"
          position={Position.Right}
          className={`rf-handle-v2 ${selected ? 'rf-handle-v2-selected' : ''}`}
        />
      </div>
    </>
  );
}
