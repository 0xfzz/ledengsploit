import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { LogIn, LogOut } from 'lucide-react';

export function BridgeNode({ data }: NodeProps) {
  const isInput = data.bridgeType === 'input';

  return (
    <div
      className="group relative flex min-w-[200px] flex-col overflow-hidden rounded-xl bg-[var(--color-surface-container-lowest)] transition-all duration-200"
      style={{
        border: '1.5px solid rgba(9, 105, 218, 0.15)'
      }}
    >
      <div className="flex items-center gap-2.5 px-5 pt-4 pb-2">
        <div className="flex h-5 w-5 items-center justify-center rounded-md bg-[rgba(9,105,218,0.06)]">
          {isInput ? (
            <LogIn size={13} strokeWidth={1.5} className="text-[var(--color-primary)]" />
          ) : (
            <LogOut size={13} strokeWidth={1.5} className="text-[var(--color-primary)]" />
          )}
        </div>
        <span className="text-xs font-bold text-slate-700 tracking-normal">
          Stage {isInput ? "Input" : "Output"}
        </span>
      </div>

      <div className="px-4 pb-4">
        <div
          className={`relative flex items-center min-h-[38px] rounded-md px-3 ${isInput ? 'justify-start' : 'justify-end'}`}
          style={{ background: 'var(--color-surface-container-low)' }}
        >
          <div className="flex flex-wrap gap-1.5">
            {(data.types as string[] | undefined)?.map((t: string) => (
              <span
                key={t}
                className="rounded px-2 py-0.5 text-[9px] font-medium uppercase text-slate-500"
                style={{ background: 'var(--color-surface-container-lowest)', border: '1px solid rgba(194,198,214,0.3)' }}
              >
                {t}
              </span>
            ))}
            {(!data.types || data.types.length === 0) && (
              <span className="text-[9px] font-medium uppercase text-slate-400">ANY</span>
            )}
          </div>
        </div>
      </div>

      <Handle
        type={isInput ? 'source' : 'target'}
        position={isInput ? Position.Right : Position.Left}
        className={`rf-handle-v3`}
        style={{
          top: '50%',
          background: 'var(--color-primary)',
          borderRadius: '4px',
          width: '10px',
          height: '10px'
        }}
      />
    </div>
  );
}
