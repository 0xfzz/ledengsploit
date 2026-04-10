import type { DragEvent } from 'react';
import { ArrowRightSquare, Waypoints, Cpu, Sliders, HelpCircle, BookOpen } from 'lucide-react';
import { Label } from '../../../components/ui/Label';

type EditorSidebarProps = {
  workflowName: string;
  workflowId: string;
  workflowDescription: string;
  createdAt?: number | null;
  updatedAt?: number | null;
  onDragStart: (event: DragEvent, type: string, label: string, extraData?: Record<string, unknown>) => void;
};

export function EditorSidebar({
  workflowName,
  workflowId,
  workflowDescription,
  updatedAt,
  onDragStart,
}: EditorSidebarProps) {
  return (
    <aside
      className="flex w-[240px] shrink-0 flex-col gap-0 overflow-hidden"
      style={{ background: 'var(--color-surface-container-low)' }}
    >
      {/* Workflow Metadata Section */}
      <div className="flex flex-col gap-5 p-5 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label>Workflow Name</Label>
          <div className="text-[15px] font-bold truncate tracking-tight leading-snug">
            {workflowName || 'unnamed pipeline'}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Workflow ID</Label>
          <div className="flex">
            <span
              className="rounded-md px-2.5 py-1 text-[10px] font-medium text-slate-500"
              style={{ background: 'var(--color-surface-container)' }}
            >
              {workflowId}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Description</Label>
          <p className="m-0 text-xs font-medium text-slate-500 leading-relaxed">
            {workflowDescription || 'No description provided.'}
          </p>
        </div>

        {updatedAt && (
          <div className="flex flex-col gap-1.5">
            <Label>Last Updated</Label>
            <div className="text-xs font-medium text-slate-500">
              {new Date(updatedAt * 1000).toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-5 h-[1px]" style={{ background: 'var(--color-surface-container)' }} />

      {/* Components Section */}
      <div className="flex flex-1 flex-col gap-3 px-5 py-4 overflow-y-auto">
        <Label>Components</Label>

        <div className="flex flex-col gap-0.5">
          <div
            className="group flex cursor-grab items-center gap-3 px-3 py-2 hover:bg-[var(--color-surface-container)] rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) =>
              onDragStart(e, 'input', 'Input Source', { type: 'input_source', iconName: 'database' })
            }
          >
            <ArrowRightSquare size={16} strokeWidth={1.5} className="text-slate-400" />
            <span className="text-xs font-semibold text-slate-600 tracking-tight">Input Source</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-3 py-2 hover:bg-[var(--color-surface-container)] rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'pipeline', 'Standard Pipeline', { type: 'pipeline' })}
          >
            <Waypoints size={16} strokeWidth={1.5} className="text-slate-400" />
            <span className="text-xs font-medium text-slate-600 tracking-tight">Standard Pipeline</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-3 py-2 hover:bg-[var(--color-surface-container)] rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) =>
              onDragStart(e, 'pipeline', 'Pre-Processor', { type: 'pre_processor_pipeline' })
            }
          >
            <Cpu size={16} strokeWidth={1.5} className="text-slate-400" />
            <span className="text-xs font-medium text-slate-600 tracking-tight">Pre-Processor</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-3 py-2 hover:bg-[var(--color-surface-container)] rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) =>
              onDragStart(e, 'pipeline', 'Post-Processor', { type: 'post_processor_pipeline' })
            }
          >
            <Sliders size={16} strokeWidth={1.5} className="text-slate-400" />
            <span className="text-xs font-medium text-slate-600 tracking-tight">Post-Processor</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-col gap-3 p-5 pt-0">
        <button className="flex items-center gap-2.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors border-0 bg-transparent cursor-pointer p-0">
          <BookOpen size={14} strokeWidth={1.5} />
          Documentation
        </button>
      </div>
    </aside>
  );
}
