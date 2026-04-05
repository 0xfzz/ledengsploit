import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Trash2 } from 'lucide-react';
import { IconMap } from './IconMap';

export function ToolNode({ id, data }: NodeProps) {
  const label = String(data.label ?? '');
  const short = label.includes('.') ? label.split('.').pop() ?? label : label;

  return (
    <div
      className={`group relative flex min-w-[160px] items-center rounded-lg border bg-white py-2 pl-2 pr-3 shadow-md transition-all hover:border-blue-500 hover:shadow-lg ${
        data.invalid ? 'border-red-500 bg-red-50' : 'border-slate-200'
      }`}
    >
      <div className="pointer-events-none absolute right-full top-1/2 mr-3 flex -translate-y-1/2 flex-col items-end gap-0.5">
        {(data.input_types as string[] | undefined)?.map((t: string) => (
          <span
            key={t}
            className="whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[0.6rem] font-semibold text-slate-500 shadow-sm"
          >
            {t}
          </span>
        ))}
      </div>
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: '#8c959f', width: 8, height: 8 }}
      />
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-blue-500">
          <IconMap name={data.icon as string} />
        </div>
        <span
          className="min-w-0 truncate text-[0.85rem] font-semibold text-slate-900"
          style={{ fontFamily: 'var(--font-family-mono-flow)' }}
        >
          {short}
        </span>
      </div>
      <button
        type="button"
        className="ml-1 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={() => (data.onDelete as ((nodeId: string) => void) | undefined)?.(id)}
      >
        <Trash2 size={10} />
      </button>
      <div className="pointer-events-none absolute bottom-[-2px] left-1/2 h-0.5 w-[40%] -translate-x-1/2 rounded-sm bg-[#238636] shadow-[0_0_8px_rgba(35,134,54,0.5)]" />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: '#8c959f', width: 8, height: 8 }}
      />
      <div className="pointer-events-none absolute left-full top-1/2 ml-3 flex -translate-y-1/2 flex-col items-start gap-0.5">
        {(data.output_types as string[] | undefined)?.map((t: string) => (
          <span
            key={t}
            className="whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[0.6rem] font-semibold text-slate-500 shadow-sm"
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
