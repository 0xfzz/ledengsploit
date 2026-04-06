import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { LogIn, LogOut, Info } from 'lucide-react';

export function BridgeNode({ data }: NodeProps) {
  const isInput = data.bridgeType === 'input';
  
  return (
    <div className={`group relative flex min-w-[200px] flex-col overflow-hidden rounded-xl border-2 bg-white shadow-xl transition-all hover:shadow-2xl ${
      isInput ? 'border-emerald-500/30 ring-4 ring-emerald-500/5' : 'border-indigo-500/30 ring-4 ring-indigo-500/5'
    }`}>
      <div className={`flex items-center justify-between px-3 py-2 ${
        isInput ? 'bg-emerald-500 text-white' : 'bg-indigo-500 text-white'
      }`}>
        <div className="flex items-center gap-2">
          {isInput ? (
            <LogIn size={14} className="animate-pulse" />
          ) : (
            <LogOut size={14} className="animate-pulse" />
          )}
          <span className="text-[0.65rem] font-black uppercase tracking-[0.1em]">
            {isInput ? 'Stage Input' : 'Stage Output'}
          </span>
        </div>
        <Info size={12} className="opacity-50" />
      </div>
      
      <div className="flex flex-col gap-1.5 p-3">
        <span className="text-[0.8rem] font-bold text-slate-800 line-clamp-1">
          {data.label}
        </span>
        
        <div className="flex flex-wrap gap-1.5 pt-1">
          {(data.types as string[] | undefined)?.map((t: string) => (
            <span
              key={t}
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[0.6rem] font-bold uppercase transition-colors ${
                isInput 
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700' 
                  : 'border-indigo-200 bg-indigo-50 text-indigo-700'
              }`}
            >
              {t}
            </span>
          ))}
          {(!data.types || data.types.length === 0) && (
            <span className="text-[0.6rem] font-medium italic text-slate-400">No type restriction</span>
          )}
        </div>
      </div>

      <div className={`h-1 w-full mt-auto ${
        isInput ? 'bg-emerald-500/10' : 'bg-indigo-500/10'
      }`} />

      {isInput ? (
        <Handle
          type="source"
          position={Position.Right}
          style={{ 
            background: '#10b981', 
            width: 12, 
            height: 12,
            border: '2px solid white',
            right: -6
          }}
          className="transition-transform group-hover:scale-125"
        />
      ) : (
        <Handle
          type="target"
          position={Position.Left}
          style={{ 
            background: '#6366f1', 
            width: 12, 
            height: 12,
            border: '2px solid white',
            left: -6
          }}
          className="transition-transform group-hover:scale-125"
        />
      )}
    </div>
  );
}
