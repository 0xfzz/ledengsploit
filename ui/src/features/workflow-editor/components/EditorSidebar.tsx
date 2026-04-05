import type { DragEvent } from 'react';
import { Database, Layers } from 'lucide-react';
import { stageTypes, availableToolsBackup } from '../constants';
import { IconMap } from '../nodes/IconMap';

type EditorSidebarProps = {
  onDragStart: (event: DragEvent, type: string, label: string, extraData?: Record<string, unknown>) => void;
  onAddStage: () => void;
};

export function EditorSidebar({ onDragStart, onAddStage }: EditorSidebarProps) {
  return (
    <aside className="flex w-[260px] shrink-0 flex-col gap-8 overflow-y-auto border-r border-slate-200 bg-white px-4 py-6">
      <div className="flex flex-col gap-4">
        <div className="text-[0.65rem] font-extrabold tracking-wider text-slate-400">COMPONENTS</div>
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="flex cursor-grab flex-col items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-3 transition-all hover:border-primary hover:shadow-sm active:cursor-grabbing"
            draggable
            onDragStart={(e) => onDragStart(e, 'input', 'Input', { iconName: 'database' })}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-50 text-primary">
              <Database size={16} />
            </div>
            <span className="text-center text-[0.65rem] font-semibold text-slate-900">Input Source</span>
          </div>

          {stageTypes.map((stage) => (
            <div
              key={stage.id}
              className="flex cursor-grab flex-col items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-3 transition-all hover:border-primary hover:shadow-sm active:cursor-grabbing"
              draggable
              onDragStart={(e) => onDragStart(e, 'stage', stage.name, { type: stage.id })}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-50 text-primary">
                <Layers size={16} />
              </div>
              <span className="text-center text-[0.65rem] font-semibold text-slate-900">{stage.name}</span>
            </div>
          ))}

          <div
            className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-white px-2 py-3 transition-all hover:border-primary hover:bg-sky-50"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onAddStage()}
            onClick={onAddStage}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-50 text-primary">
              <Database size={16} />
            </div>
            <span className="text-center text-[0.65rem] font-semibold text-slate-900">New Stage</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="text-[0.65rem] font-extrabold tracking-wider text-slate-400">TOOLS LIBRARY</div>
        <div className="flex flex-col gap-2">
          {availableToolsBackup.map((tool) => (
            <div
              key={tool.id}
              className="flex cursor-grab items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-[0.8rem] font-medium transition-all hover:border-primary hover:shadow-sm active:cursor-grabbing"
              draggable
              onDragStart={(e) => onDragStart(e, 'tool', tool.id, { iconName: tool.iconName })}
            >
              <IconMap name={tool.iconName} />
              <span>{tool.name}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
