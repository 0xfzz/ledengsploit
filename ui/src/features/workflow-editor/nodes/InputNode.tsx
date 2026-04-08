import { useMemo } from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { ArrowRightSquare } from 'lucide-react';

export function InputNode({ data, selected }: NodeProps) {
  const label = String(data.label ?? 'Input');

  const typeStyle = useMemo(() => ({
    border: selected ? 'border-2 border-amber-400' : 'border-2 border-slate-200',
    accent: 'bg-[#ffcc00]',
    icon: 'text-[#ffcc00]',
  }), [selected]);

  return (
    <div className="relative group">
      <div
        className={`w-[260px] rounded-xl border-2 bg-white pb-5 overflow-hidden transition-all duration-300 ${typeStyle.border}`}
      >
        {/* Accent Top Border Integrated */}
        <div className={`h-[6px] w-full mb-4 ${typeStyle.accent}`} />
        
        <div className="px-5">
          <div className="mb-5 flex items-center gap-3">
            <ArrowRightSquare size={22} strokeWidth={2.5} className={typeStyle.icon} />
            <span className="text-base font-bold text-slate-800">{label}</span>
          </div>

          <div className="flex w-full items-center gap-4 rounded-lg bg-[#f8fafc] px-4 py-3 border-2 border-slate-200">
            <span className="text-xs font-bold uppercase text-[#94a3b8]">Out</span>
            <span className="text-sm font-bold text-slate-700 uppercase">
              {(data.output_types as string[] | undefined)?.length
                ? (data.output_types as string[]).join(', ').toUpperCase()
                : 'RAW_INPUT'}
            </span>
          </div>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className={`rf-handle-v3 ${selected ? 'rf-handle-v3-selected' : ''}`}
        />
      </div>
    </div>
  );
}
