import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { TopBar } from '../../../components/layout/TopBar';
import { ArrowLeft, ChevronRight, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type Props = {
  workflowName: string;
  hasUnsavedChanges: boolean;
  isRunning: boolean;
  onSave: () => void;
  onExecute: () => void;
};

export function WorkflowEditorHeader({
  workflowName,
  hasUnsavedChanges,
  isRunning,
  onSave,
  onExecute
}: Props) {
  const navigate = useNavigate();

  return (
    <TopBar
      centerContent={
        <nav className="flex items-center gap-5 text-sm font-semibold">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft size={14} />}
            onClick={() => navigate('/')}
          >
            Back
          </Button>
          
          <div className="flex items-center gap-2 text-slate-400">
            <span className="hover:text-slate-600 cursor-pointer transition-colors" onClick={() => navigate('/')}>Workflows</span>
            <ChevronRight size={14} className="opacity-40" />
            <span className="text-slate-900">{workflowName}</span>
          </div>
          
          {hasUnsavedChanges && (
            <Badge variant="warning" className="border border-amber-100 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              Unsaved Changes
            </Badge>
          )}
          <div className="mx-6 h-8 w-[1.5px] bg-slate-200/50" />
        </nav>
      }
      actionsContent={
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={onSave}
          >
            Save Workflow
          </Button>
          
          <Button
            variant="primary"
            leftIcon={!isRunning && <Play size={16} fill="currentColor" />}
            isLoading={isRunning}
            onClick={onExecute}
          >
            {isRunning ? 'RUNNING...' : 'Execute Run'}
          </Button>
        </div>
      }
    />
  );
}
