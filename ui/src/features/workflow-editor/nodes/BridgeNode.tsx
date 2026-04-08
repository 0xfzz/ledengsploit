import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { LogIn, LogOut } from 'lucide-react';

export function BridgeNode({ data }: NodeProps) {
  const isInput = data.bridgeType === 'input';
  
  return (
    <div className="group relative flex min-w-[200px] flex-col overflow-hidden rounded-xl bg-white border-2 border-slate-300 transition-all hover:bg-slate-50/50">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-2">
        {isInput ? (
          <LogIn size={18} strokeWidth={2.5} className="text-blue-600" />
        ) : (
          <LogOut size={18} strokeWidth={2.5} className="text-blue-600" />
        )}
        <span className="text-sm font-bold text-slate-800">
          {isInput ? 'Stage Input' : 'Stage Output'}
        </span>
      </div>
      
      <div className="px-3 pb-4">
        <div className={`relative flex items-center min-h-[44px] rounded-lg border-2 border-slate-100 bg-[#f8fafc] px-3 ${isInput ? 'justify-start' : 'justify-end'}`}>
          <div className="flex flex-wrap gap-2">
            {(data.types as string[] | undefined)?.map((t: string) => (
              <span
                key={t}
                className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-black uppercase text-slate-500"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {isInput ? (
        <Handle
          type="source"
          position={Position.Right}
          style={{ 
            background: '#2563eb', 
            width: 14, 
            height: 14,
            border: '3px solid white',
            right: -7,
            top: '65%'
          }}
          className="transition-transform group-hover:scale-110"
        />
      ) : (
        <Handle
          type="target"
          position={Position.Left}
          style={{ 
            background: '#2563eb', 
            width: 14, 
            height: 14,
            border: '3px solid white',
            left: -7,
            top: '65%'
          }}
          className="transition-transform group-hover:scale-110"
        />
      )}
    </div>
  );
}
