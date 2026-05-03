import React, { useState, useEffect } from 'react';
import type { Node, Edge, NodeTypes, Connection } from 'reactflow';
import ReactFlow, { Background, BackgroundVariant, useReactFlow } from 'reactflow';

export function ZoomControls() {
  const { zoomIn, zoomOut, getViewport } = useReactFlow();
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const interval = setInterval(() => {
      setZoom(Math.round(getViewport().zoom * 100));
    }, 200);
    return () => clearInterval(interval);
  }, [getViewport]);

  return (
    <div
      className="absolute left-8 top-8 z-10 flex h-9 items-center justify-center gap-0 rounded-xl bg-[var(--color-surface-container-lowest)] overflow-hidden transition-all duration-200"
      style={{ border: '1.5px solid rgba(9, 105, 218, 0.15)' }}
    >
      <button
        type="button"
        className="flex h-full w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-slate-400 hover:bg-[var(--color-surface-container)] transition-colors"
        onClick={() => zoomIn()}
      >
        <span className="text-lg font-bold">+</span>
      </button>
      <div className="h-3 w-[1px] bg-slate-100" />
      <button
        type="button"
        className="flex h-full w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-slate-400 hover:bg-[var(--color-surface-container)] transition-colors"
        onClick={() => zoomOut()}
      >
        <span className="text-lg font-bold">-</span>
      </button>
      <div className="h-3 w-[1px] bg-slate-100" />
      <div className="flex w-14 items-center justify-center text-[10px] font-bold text-slate-400">
        {zoom}%
      </div>
    </div>
  );
}

type Props = {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: any;
  onEdgesChange: any;
  onConnect: (params: Connection) => void;
  onInit: (instance: any) => void;
  onDrop: (event: React.DragEvent) => void;
  onDragOver: (event: React.DragEvent) => void;
  onSelectionChange: (params: { nodes: Node[] }) => void;
  onNodeDoubleClick: (event: React.MouseEvent, node: Node) => void;
  nodeTypes: NodeTypes;
  defaultEdgeOptions: any;
  isSubFlowActive: boolean;
};

export const WorkflowEditorCanvas = React.forwardRef<HTMLDivElement, Props>(({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onInit,
  onDrop,
  onDragOver,
  onSelectionChange,
  onNodeDoubleClick,
  nodeTypes,
  defaultEdgeOptions,
  isSubFlowActive
}, ref) => {

  return (
    <main 
      className="relative min-h-0 min-w-0 flex-1 bg-[#fcfdfe]" 
      ref={ref}
    >
      <ZoomControls />

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={onInit}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onSelectionChange={onSelectionChange}
        onNodeDoubleClick={onNodeDoubleClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        elementsSelectable={!isSubFlowActive}
        nodesDraggable={!isSubFlowActive}
        nodesConnectable={!isSubFlowActive}
        deleteKeyCode={isSubFlowActive ? null : ['Backspace', 'Delete']}
        fitView
        minZoom={0.2}
      >
        <Background color="#cbd5e1" gap={30} variant={BackgroundVariant.Dots} className="opacity-20" />
      </ReactFlow>
    </main>
  );
});
