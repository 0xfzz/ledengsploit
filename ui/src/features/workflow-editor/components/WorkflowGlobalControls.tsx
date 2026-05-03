import { type Node, type Edge, type NodeTypes } from 'reactflow';
import { ToastStack, type ToastItem } from './ToastStack';
import { SubFlowModal } from './SubFlowModal';
import { LogViewer } from './LogViewer';
import { BottomBar } from './BottomBar';
import { type ToolCatalogEntry } from '../toolCatalog';

type Props = {
  workflowId: string;
  workflowName: string;
  activeRunId: string | null;
  onSelectRun: (runId: string | null) => void;
  toasts: ToastItem[];
  
  // Subflow props
  activeSubFlowId: string | null;
  availableTools: ToolCatalogEntry[];
  subNodes: Node[];
  subEdges: Edge[];
  setSubNodes: any;
  setSubEdges: any;
  onSubNodesChange: any;
  onSubEdgesChange: any;
  onCloseSubFlow: () => void;
  onSaveSubFlow: (newNodes: Node[], newEdges: Edge[]) => void;
  nodes: Node[]; // For referencing pipelineName
  nodeTypes: any;

  // Logs props
  isLogOpen: boolean;
  isLogMinimized: boolean;
  onToggleLogs: () => void;
  onMinimizeLogs: () => void;

  // Status/Bottom props
  derivedStatus: 'running' | 'success' | 'error' | 'ready';
  
  // File Upload
  onFileUpload: (nodeId: string, content: string, fileName: string) => void;
};

export function WorkflowGlobalControls({
  workflowId,
  workflowName,
  activeRunId,
  onSelectRun,
  toasts,
  activeSubFlowId,
  availableTools,
  subNodes,
  subEdges,
  setSubNodes,
  setSubEdges,
  onSubNodesChange,
  onSubEdgesChange,
  onCloseSubFlow,
  onSaveSubFlow,
  nodes,
  nodeTypes,
  isLogOpen,
  isLogMinimized,
  onToggleLogs,
  onMinimizeLogs,
  derivedStatus,
  onFileUpload
}: Props) {
  
  return (
    <>
      <ToastStack toasts={toasts} />

      <input
        id="node-file-upload"
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (re) => {
            const nodeId = (window as any).activeFileUploadNodeId;
            if (nodeId) onFileUpload(nodeId, re.target?.result as string, file.name);
          };
          reader.readAsText(file);
        }}
      />

      <SubFlowModal
        open={!!activeSubFlowId}
        pipelineId={activeSubFlowId || ''}
        pipelineName={nodes.find((n) => n.id === activeSubFlowId)?.data.label || ''}
        availableTools={availableTools}
        nodes={subNodes}
        edges={subEdges}
        setNodes={setSubNodes}
        setEdges={setSubEdges}
        onNodesChange={onSubNodesChange}
        onEdgesChange={onSubEdgesChange}
        onClose={onCloseSubFlow}
        onSave={onSaveSubFlow}
        nodeTypes={nodeTypes as NodeTypes}
      />

      <LogViewer
         workflowId={workflowId}
         runId={activeRunId}
         onSelectRun={onSelectRun}
         isOpen={isLogOpen}
         isMinimized={isLogMinimized}
         onToggle={onToggleLogs}
         onMinimizeToggle={onMinimizeLogs}
         pipelines={nodes.filter(n => n.type === 'pipeline').map(n => ({ id: n.id, name: n.data.label }))}
      />

      <BottomBar 
        isLogVisible={isLogOpen}
        onToggleLogs={onToggleLogs}
        status={derivedStatus}
        workflowName={workflowName}
      />
    </>
  );
}
