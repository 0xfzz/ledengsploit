import { useState, useCallback, useRef, useMemo, useEffect, type DragEvent } from 'react';
import { useParams } from 'react-router-dom';
import type { Node, NodeTypes } from 'reactflow';
import { ReactFlowProvider } from 'reactflow';
import 'reactflow/dist/style.css';
import './reactflow-overrides.css';

import { defaultEdgeOptions } from './constants';
import { PipelineNode } from './nodes/PipelineNode';
import { InputNode } from './nodes/InputNode';
import { ToolNode } from './nodes/ToolNode';
import { BridgeNode } from './nodes/BridgeNode';

import { EditorSidebar } from './components/EditorSidebar';
import { PropertiesPanel } from './components/PropertiesPanel';
import { WorkflowEditorHeader } from './components/WorkflowEditorHeader';
import { WorkflowEditorCanvas } from './components/WorkflowEditorCanvas';
import { WorkflowGlobalControls } from './components/WorkflowGlobalControls';

import { useToasts } from './hooks/useToasts';
import { useWorkflowState } from './hooks/useWorkflowState';
import { useWorkflowExecution } from './hooks/useWorkflowExecution';
import { useSubFlowLogic } from './hooks/useSubFlowLogic';
import { apiUrl } from '../../lib/api';

export default function WorkflowEditorPage() {
  return (
    <ReactFlowProvider>
      <WorkflowEditor />
    </ReactFlowProvider>
  );
}

function WorkflowEditor() {
  const { workflowId } = useParams<{ workflowId: string }>();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const { toasts, showToast } = useToasts();

  const {
    nodes, setNodes, onNodesChange,
    edges, setEdges, onEdgesChange,
    onConnect,
    hasUnsavedChanges, setHasUnsavedChanges,
    workflowName, workflowDescription, updatedAt,
    selectedNodeId, setSelectedNodeId,
    localInputs, updateLocalInput,
    inputMetadata, updateInputMode,
    deleteNode, renameNode,
    availableTools,
    handleSaveWorkflow
  } = useWorkflowState(workflowId, showToast);

  const {
    isRunning, activeRunId, nodeStatus, derivedStatus,
    handleExecuteRun, setActiveRunId
  } = useWorkflowExecution(workflowId, showToast);


  const {
    activeSubFlowId, setActiveSubFlowId,
    subNodes, subEdges,
    setSubNodes, setSubEdges,
    onSubNodesChange, onSubEdgesChange,
    openSubFlowEditor, handleSubFlowSave
  } = useSubFlowLogic(nodes, edges, setNodes, setEdges, setHasUnsavedChanges, availableTools);

  const [isLogOpen, setIsLogOpen] = useState(false);
  const [isLogMinimized, setIsLogMinimized] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);

  const onSelectionChange = useCallback((params: { nodes: Node[] }) => {
    setSelectedNodeId(params.nodes[0]?.id || null);
  }, [setSelectedNodeId]);

  const onDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback((event: DragEvent) => {
    event.preventDefault();
    const type = event.dataTransfer.getData('application/reactflow');
    const label = event.dataTransfer.getData('application/reactflow-label');
    const extraDataRaw = event.dataTransfer.getData('application/reactflow-extra');
    const extraData = extraDataRaw ? JSON.parse(extraDataRaw) : {};

    if (!type || !reactFlowInstance) return;

    const position = reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const newNodeId = `${type}-${Math.random().toString(36).substr(2, 9)}`;

    const newNode: Node = {
      id: newNodeId,
      type,
      position,
      data: {
        label,
        ...extraData,
        onRename: renameNode,
        onDelete: deleteNode,
        onModeChange: updateInputMode,
        onInputChange: updateLocalInput,
        mode: inputMetadata[newNodeId]?.mode || 'text',
        inputValue: localInputs[newNodeId] || '',
        fileName: inputMetadata[newNodeId]?.fileName,
        input_types: [],
        output_types: type === 'input' ? ['raw_input'] : [],
      },
    };

    setNodes((nds) => nds.concat(newNode));
    setHasUnsavedChanges(true);
  }, [reactFlowInstance, setNodes, deleteNode, renameNode, inputMetadata, localInputs, updateInputMode, updateLocalInput, setHasUnsavedChanges]);

  const rawSelectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedNode = rawSelectedNode ? {
    ...rawSelectedNode,
    data: {
      ...rawSelectedNode.data,
      onRename: renameNode,
      onDelete: deleteNode,
      onModeChange: updateInputMode,
      onInputChange: updateLocalInput,
      mode: inputMetadata[rawSelectedNode.id]?.mode || 'text',
      inputValue: localInputs[rawSelectedNode.id] || '',
      fileName: inputMetadata[rawSelectedNode.id]?.fileName,
    }
  } : undefined;

  const onPropertiesDrop = useCallback((e: DragEvent) => {
      const dragType = e.dataTransfer.getData('application/reactflow');
      if (dragType === 'tool') showToast('Tool sequences are now managed via the Visual Editor.', 'info');
  }, [showToast]);

  const nodeTypes = useMemo(() => ({
    pipeline: PipelineNode,
    tool: ToolNode,
    input: InputNode,
    bridge: BridgeNode,
  }), []);

  // Update node statuses safely without breaking React Flow's drag state
  useEffect(() => {
    setNodes((nds) => nds.map(n => {
      const currentStatus = nodeStatus[n.id];
      if (n.data.status !== currentStatus) {
        return { ...n, data: { ...n.data, status: currentStatus } };
      }
      return n;
    }));
  }, [nodeStatus, setNodes]);

  const handleExecute = async () => {
    setIsLogOpen(true);
    setIsLogMinimized(false);
    await handleExecuteRun();
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white">
      <WorkflowEditorHeader 
        workflowName={workflowName}
        hasUnsavedChanges={hasUnsavedChanges}
        isRunning={isRunning}
        onSave={handleSaveWorkflow}
        onExecute={handleExecute}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EditorSidebar
          workflowName={workflowName}
          workflowId={workflowId || ''}
          workflowDescription={workflowDescription}
          updatedAt={updatedAt}
          onDragStart={(e, type, label, extra) => {
            e.dataTransfer.setData('application/reactflow', type);
            e.dataTransfer.setData('application/reactflow-label', label);
            if (extra) e.dataTransfer.setData('application/reactflow-extra', JSON.stringify(extra));
          }}
        />

        <WorkflowEditorCanvas 
          ref={reactFlowWrapper}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onInit={setReactFlowInstance}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onSelectionChange={onSelectionChange}
          onNodeDoubleClick={(_e, node) => {
              if (node.type === 'pipeline' && !isRunning) openSubFlowEditor(node.id);
          }}
          nodeTypes={nodeTypes as NodeTypes}
          defaultEdgeOptions={defaultEdgeOptions}
          isSubFlowActive={!!activeSubFlowId}
        />

        <PropertiesPanel
          selectedNode={selectedNode}
          onDragOver={onDragOver}
          onDrop={onPropertiesDrop}
          onRename={renameNode}
          onDelete={deleteNode}
          onOpenSubFlowEditor={openSubFlowEditor}
          onFetchInput={async (id: string) => {
            try {
              const res = await fetch(apiUrl(`/workflows/${workflowId}/input`));
              const data = await res.json();
              updateLocalInput(id, data.content);
              showToast('Input targets loaded successfully', 'success');
            } catch (e) {
              showToast('Failed to load input targets', 'error');
            }
          }}
        />
      </div>

      <WorkflowGlobalControls 
        workflowId={workflowId || ''}
        workflowName={workflowName}
        activeRunId={activeRunId}
        onSelectRun={setActiveRunId}
        toasts={toasts}
        
        activeSubFlowId={activeSubFlowId}
        availableTools={availableTools}
        subNodes={subNodes}
        subEdges={subEdges}
        setSubNodes={setSubNodes}
        setSubEdges={setSubEdges}
        onSubNodesChange={onSubNodesChange}
        onSubEdgesChange={onSubEdgesChange}
        onCloseSubFlow={() => setActiveSubFlowId(null)}
        onSaveSubFlow={handleSubFlowSave}
        nodes={nodes}
        nodeTypes={nodeTypes}

        isLogOpen={isLogOpen}
        isLogMinimized={isLogMinimized}
        onToggleLogs={() => setIsLogOpen(prev => !prev)}
        onMinimizeLogs={() => setIsLogMinimized(prev => !prev)}

        derivedStatus={derivedStatus}
        onFileUpload={(nodeId: string, content: string, fileName: string) => updateLocalInput(nodeId, content, fileName)}
      />
    </div>
  );
}
