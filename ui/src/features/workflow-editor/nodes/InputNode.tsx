import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { ArrowRightSquare } from 'lucide-react';

export function InputNode({ data, selected }: NodeProps) {
  const label = String(data.label ?? 'Input');

  return (
    <div className="relative group">
      <div
        className="w-[260px] rounded-xl bg-[var(--color-surface-container-lowest)] pb-5 overflow-hidden transition-all duration-200"
        style={{
          border: selected
            ? '1.5px solid #f59e0b'
            : '1.5px solid rgba(245, 158, 11, 0.20)',
        }}
      >
        <div className="px-5 pt-5">
          <div className="mb-5 flex items-center gap-2.5">
            <ArrowRightSquare size={16} strokeWidth={1.5} className="text-amber-500" />
            <span className="text-sm font-semibold text-[var(--color-on-surface)] tracking-tight">{label}</span>
          </div>

          <div
            className="flex w-full items-center gap-3 rounded-md px-3 py-1.5"
            style={{ background: 'var(--color-surface-container)' }}
          >
            <span className="text-[9px] font-semibold uppercase text-slate-400">
              Out
            </span>
            <span className="text-[10px] font-medium text-slate-500 uppercase tracking-tight">
              {(data.output_types as string[] | undefined)?.length
                ? (data.output_types as string[]).join(', ')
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
