import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { Trash2 } from 'lucide-react';
import { IconMap } from './IconMap';

export function ToolNode({ id, data }: NodeProps) {
  const label = String(data.label ?? '');
  const short = label.includes('.') ? label.split('.').pop() ?? label : label;

  return (
    <div className="group flex min-w-[280px] flex-col rounded-xl border-2 border-blue-600 bg-white p-4 transition-all hover:bg-slate-50/30">
      {/* Top Header Row */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center text-blue-600">
            <IconMap name={data.icon as string} size={18} />
          </div>
          <span className="text-base font-bold text-slate-800">
            {short}
          </span>
        </div>
        
        <button
          type="button"
          className="cursor-pointer text-blue-600 opacity-60 transition-opacity hover:opacity-100 border-0 bg-transparent p-1"
          onClick={() => (data.onDelete as ((nodeId: string) => void) | undefined)?.(id)}
        >
          <Trash2 size={16} strokeWidth={2} />
        </button>
      </div>

      {/* Columns Row */}
      <div className="flex gap-3 h-full min-h-[80px]">
        {/* Input Column */}
        <div className="relative flex flex-1 flex-col items-center rounded-lg bg-slate-100/70 p-3 pt-2">
          <span className="mb-2 text-xs font-black uppercase text-slate-500">
            Input
          </span>
          {(data.input_types as string[] | undefined)?.map((t: string, idx: number) => (
            <span key={`${t}-${idx}`} className="text-xs font-bold uppercase text-slate-500 mb-1">
              {t}
            </span>
          ))}
          {(!data.input_types || data.input_types.length === 0) && (
            <span className="text-xs font-bold uppercase text-slate-400">NONE</span>
          )}
          
          <Handle
            type="target"
            position={Position.Left}
            style={{ 
              background: '#94a3b8', 
              width: 12, 
              height: 12,
              border: '2px solid white',
              left: -6,
              top: '50%'
            }}
          />
        </div>

        {/* Output Column */}
        <div className="relative flex flex-1 flex-col items-center rounded-lg border border-slate-100 bg-white p-3 pt-2">
          <span className="mb-2 text-xs font-black uppercase text-blue-700">
            Output
          </span>
          {(data.output_types as string[] | undefined)?.map((t: string, idx: number) => (
            <span key={`${t}-${idx}`} className="text-xs font-bold uppercase text-blue-600 mb-1">
              {t}
            </span>
          ))}
          {(!data.output_types || data.output_types.length === 0) && (
            <span className="text-xs font-bold uppercase text-blue-400">NONE</span>
          )}

          <Handle
            type="source"
            position={Position.Right}
            style={{ 
              background: '#2563eb', 
              width: 14, 
              height: 14,
              border: '3px solid white',
              right: -7,
              top: '50%'
            }}
          />
        </div>
      </div>
    </div>
  );
}
