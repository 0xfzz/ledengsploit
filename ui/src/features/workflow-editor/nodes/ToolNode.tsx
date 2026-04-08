import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Trash2 } from 'lucide-react';
import { IconMap } from './IconMap';

export function ToolNode({ id, data }: NodeProps) {
  const label = String(data.label ?? '');
  const short = label.includes('.') ? label.split('.').pop() ?? label : label;

  return (
    <div
      className="group flex min-w-[260px] flex-col rounded-xl bg-[var(--color-surface-container-lowest)] p-4 transition-all duration-200"
      style={{
        border: '1.5px solid rgba(9, 105, 218, 0.15)',
      }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-md"
            style={{ background: 'rgba(9, 105, 218, 0.07)' }}
          >
            <IconMap name={data.icon as string} size={14} />
          </div>
          <span className="text-sm font-semibold text-[var(--color-on-surface)] tracking-tight">
            {short}
          </span>
        </div>

        <button
          type="button"
          className="cursor-pointer text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity border-0 bg-transparent p-1 rounded hover:text-red-400"
          onClick={() => (data.onDelete as ((nodeId: string) => void) | undefined)?.(id)}
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
      </div>

      {/* IO Columns */}
      <div className="flex gap-2 h-full min-h-[64px]">
        {/* Input Column */}
        <div
          className="relative flex flex-1 flex-col items-center rounded-lg p-3 pt-2"
          style={{ background: 'var(--color-surface-container)' }}
        >
          <span className="mb-2 text-[9px] font-bold uppercase tracking-normal text-slate-400 font-sans">
            INPUT
          </span>
          {(data.input_types as string[] | undefined)?.map((t: string, idx: number) => (
            <span key={`${t}-${idx}`} className="text-[9px] font-medium uppercase text-slate-500 mb-0.5">
              {t}
            </span>
          ))}
          {(!data.input_types || data.input_types.length === 0) && (
            <span className="text-[9px] font-medium uppercase text-slate-400">NONE</span>
          )}

          <Handle
            type="target"
            position={Position.Left}
            style={{
              background: 'var(--color-outline-variant)',
              width: 10,
              height: 10,
              border: '2px solid white',
              left: -5,
              top: '50%',
            }}
          />
        </div>

        {/* Output Column */}
        <div
          className="relative flex flex-1 flex-col items-center rounded-lg p-3 pt-2"
          style={{
            background: 'rgba(9, 105, 218, 0.04)',
            border: '1px solid rgba(9, 105, 218, 0.10)',
          }}
        >
          <span className="mb-2 text-[9px] font-bold uppercase tracking-normal text-[var(--color-primary)] opacity-70 font-sans">
            OUTPUT
          </span>
          {(data.output_types as string[] | undefined)?.map((t: string, idx: number) => (
            <span key={`${t}-${idx}`} className="text-[9px] font-medium uppercase text-[var(--color-primary)] opacity-70 mb-0.5">
              {t}
            </span>
          ))}
          {(!data.output_types || data.output_types.length === 0) && (
            <span className="text-[9px] font-medium uppercase text-[var(--color-primary)] opacity-40">NONE</span>
          )}

          <Handle
            type="source"
            position={Position.Right}
            style={{
              background: 'var(--color-primary)',
              width: 12,
              height: 12,
              border: '2px solid white',
              right: -6,
              top: '50%',
            }}
          />
        </div>
      </div>
    </div>
  );
}
