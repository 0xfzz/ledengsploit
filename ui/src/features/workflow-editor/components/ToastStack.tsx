import { IconMap } from '../nodes/IconMap';

export type ToastItem = {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
  exiting?: boolean;
};

type ToastStackProps = {
  toasts: ToastItem[];
};

export function ToastStack({ toasts }: ToastStackProps) {
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[9999] flex -translate-x-1/2 flex-col gap-3">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 ring-1 ring-slate-100 transition-all duration-300 ${
            toast.type === 'success' ? 'border-l-4 border-success' : ''
          } ${toast.type === 'error' ? 'border-l-4 border-red-500' : ''} ${
            toast.type === 'info' ? 'border-l-4 border-slate-300' : ''
          } ${toast.exiting ? 'translate-y-[-10px] opacity-0' : 'toast-enter opacity-100'}`}
        >
          <IconMap
            name={toast.type === 'error' ? 'shield' : toast.type === 'success' ? 'zap' : 'terminal'}
          />
          <div className="text-sm text-slate-800">{toast.message}</div>
        </div>
      ))}
    </div>
  );
}
