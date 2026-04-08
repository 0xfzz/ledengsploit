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
  onDragStart
}: EditorSidebarProps) {
  return (
    <aside className="flex w-[240px] shrink-0 flex-col gap-0 border-r-2 border-slate-300 bg-[#f4f6f8] overflow-hidden">
      {/* Workflow Metadata Section */}
      <div className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-1.5">
          <Label>Workflow Name</Label>
          <div className="text-lg font-bold text-blue-600 truncate">{workflowName || 'unnamed pipeline'}</div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Workflow ID</Label>
          <div className="flex">
            <span className="rounded-md bg-[#e2e8f0] px-2.5 py-0.5 font-mono text-sm text-slate-500">
              {workflowId}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Description</Label>
          <p className="m-0 text-sm font-semibold text-slate-700">
            {workflowDescription || "No description provided."}
          </p>
        </div>

        {updatedAt && (
          <div className="flex flex-col gap-1.5">
            <Label>Last Updated</Label>
            <div className="text-sm font-semibold text-slate-700">
              {new Date(updatedAt * 1000).toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Components Section */}
      <div className="flex flex-1 flex-col gap-5 px-5 pb-5 overflow-y-auto">
        <Label>Components</Label>

        <div className="flex flex-col gap-2">
          <div
            className="group flex cursor-grab items-center gap-3 px-2 py-1.5 hover:bg-slate-200/50 rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'input', 'Input Source', { type: 'input_source', iconName: 'database' })}
          >
            <ArrowRightSquare size={20} strokeWidth={2} className="text-blue-600" />
            <span className="text-sm font-bold text-blue-600 transition-colors">Input Source</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-2 py-1.5 hover:bg-slate-200/50 rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'pipeline', 'Standard Pipeline', { type: 'pipeline' })}
          >
            <Waypoints size={20} strokeWidth={2} className="text-slate-600" />
            <span className="text-sm text-slate-600 transition-colors">Standard Pipeline</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-2 py-1.5 hover:bg-slate-200/50 rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'pipeline', 'Pre-Processor', { type: 'pre_processor_pipeline' })}
          >
            <Cpu size={20} strokeWidth={2} className="text-slate-600" />
            <span className="text-sm text-slate-600 transition-colors">Pre-Processor</span>
          </div>

          <div
            className="group flex cursor-grab items-center gap-3 px-2 py-1.5 hover:bg-slate-200/50 rounded-lg transition-colors active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'pipeline', 'Post-Processor', { type: 'pre_processor_pipeline' })}
          >
            <Sliders size={20} strokeWidth={2} className="text-slate-600" />
            <span className="text-sm text-slate-600 transition-colors">Post-Processor</span>
          </div>
        </div>
      </div>

      {/* Footer Section */}
      <div className="flex flex-col gap-4 p-7 pt-0">
        <button className="flex items-center gap-3 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors border-0 bg-transparent cursor-pointer p-0">
          <BookOpen size={18} className="opacity-60" />
          Documentation
        </button>
        <button className="flex items-center gap-3 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors border-0 bg-transparent cursor-pointer p-0">
          <HelpCircle size={18} className="opacity-60" />
          Support
        </button>
      </div>
    </aside>
  );
}
