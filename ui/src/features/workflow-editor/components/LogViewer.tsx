import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { 
  Terminal, ChevronDown, ChevronUp, Activity, 
  TerminalSquare, Layers, List, X,
  History, Clock, RotateCw, CheckCircle2, XCircle
} from 'lucide-react';
import { apiUrl } from '../../../lib/api';

interface LogEntry {
  timestamp: number;
  level: string;
  context: {
    run_id?: string;
    pipeline_id?: string;
    tool_id?: string;
  };
  message: string;
}

interface RunHistoryItem {
  run_id: string;
  workflow_id: string;
  status: 'started' | 'running' | 'completed' | 'failed' | 'pending';
  start_time?: number;
  end_time?: number;
}

interface LogViewerProps {
  workflowId: string;
  runId: string | null;
  onSelectRun: (runId: string | null) => void;
  isOpen: boolean;
  isMinimized: boolean;
  onToggle: () => void;
  onMinimizeToggle: () => void;
  pipelines: { id: string; name: string }[];
}

export const LogViewer: React.FC<LogViewerProps> = ({ 
  workflowId, 
  runId, 
  onSelectRun,
  isOpen,
  isMinimized,
  onToggle,
  onMinimizeToggle,
  pipelines
}) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [runs, setRuns] = useState<RunHistoryItem[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [activePipelineId, setActivePipelineId] = useState<'GLOBAL' | string>('GLOBAL');
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const height = 300;
  const terminalRef = useRef<HTMLDivElement>(null);
  const streamAbortController = useRef<AbortController | null>(null);

  const fetchRuns = useCallback(async () => {
    if (!workflowId) return;
    setIsHistoryLoading(true);
    try {
      const res = await fetch(apiUrl(`/workflows/${workflowId}/runs`));
      if (res.ok) {
        const data = await res.json();
        setRuns(data);
      }
    } catch (e) {
      console.error('Failed to fetch runs:', e);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    if (isOpen) fetchRuns();
  }, [isOpen, fetchRuns]);

  const appendLog = useCallback((entry: LogEntry) => {
    setLogs((prev) => [...prev, entry]);
  }, []);

  // Real-time log streaming implementation
  useEffect(() => {
    if (!runId || !isOpen) return;

    // Reset logs for new run
    setLogs([]);
    setActivePipelineId('GLOBAL');
    setActiveToolId(null);

    const startStream = async () => {
      streamAbortController.current = new AbortController();
      try {
        const response = await fetch(
          apiUrl(`/workflows/${workflowId}/runs/${runId}/logs/stream`),
          { signal: streamAbortController.current.signal }
        );

        if (!response.body) return;

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.trim()) {
              try {
                const entry = JSON.parse(line) as LogEntry;
                appendLog(entry);
              } catch (e) {
                console.error('Failed to parse log line', e);
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Log stream error:', err);
        }
      }
    };

    startStream();

    return () => {
      if (streamAbortController.current) {
        streamAbortController.current.abort();
      }
    };
  }, [workflowId, runId, isOpen, appendLog]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs, activePipelineId, activeToolId]);

  // Derive unique pipelines from logs
  const pipelinesInLogs = useMemo(() => {
    const ids = Array.from(new Set(logs.map(l => l.context.pipeline_id).filter(Boolean)));
    return pipelines.filter(p => ids.includes(p.id));
  }, [logs, pipelines]);

  // Derive tools for the active pipeline
  const toolsForSelectedPipeline = useMemo(() => {
    if (activePipelineId === 'GLOBAL') return [];
    return Array.from(new Set(
      logs
        .filter(l => l.context.pipeline_id === activePipelineId)
        .map(l => l.context.tool_id)
        .filter((id): id is string => !!id)
    ));
  }, [logs, activePipelineId]);

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    let results = logs;
    if (activePipelineId !== 'GLOBAL') {
      results = results.filter(l => l.context.pipeline_id === activePipelineId);
      if (activeToolId) {
        results = results.filter(l => l.context.tool_id === activeToolId);
      }
    }
    return results;
  }, [logs, activePipelineId, activeToolId]);

  if (!isOpen) return null;

  return (
    <div 
      className="log-viewer-panel" 
      style={{ height: isMinimized ? '40px' : `${height}px` }}
    >
      {/* Header / Pipeline Tabs */}
      <div className="flex items-center justify-between px-4 h-10 bg-slate-800 border-b border-slate-700 select-none">
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar h-full">
          <div className="flex items-center gap-2 px-3 border-r border-slate-700 h-full text-slate-400">
             <History size={14} />
             <span className="text-[10px] font-bold uppercase tracking-widest">History</span>
          </div>

          <button 
            onClick={() => { setActivePipelineId('GLOBAL'); setActiveToolId(null); }}
            className={`flex items-center gap-2 px-3 h-full text-xs font-bold transition-colors border-b-2 ${
              activePipelineId === 'GLOBAL' 
                ? 'text-blue-400 border-blue-500 bg-slate-700/50' 
                : 'text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            GLOBAL WORKFLOW
          </button>
          
          {pipelinesInLogs.map(p => (
            <button 
              key={p.id}
              onClick={() => { setActivePipelineId(p.id); setActiveToolId(null); }}
              className={`flex items-center gap-2 px-3 h-full text-xs font-bold transition-colors border-b-2 whitespace-nowrap ${
                activePipelineId === p.id 
                  ? 'text-blue-400 border-blue-500 bg-slate-700/50' 
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {p.name.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={fetchRuns}
            className="p-1.5 hover:bg-slate-700 rounded text-slate-400 hover:text-slate-200 transition-colors"
            title="Refresh History"
          >
            <RotateCw size={14} className={isHistoryLoading ? 'animate-spin' : ''} />
          </button>
          <div className="w-[1px] h-4 bg-slate-700 mx-1" />
          <button 
            onClick={onMinimizeToggle}
            className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-slate-200 transition-colors"
            title={isMinimized ? "Expand Terminal" : "Collapse Terminal"}
          >
            {isMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button 
            onClick={onToggle}
            className="p-1 hover:bg-red-500/20 rounded text-slate-400 hover:text-red-400 transition-colors"
            title="Hide Terminal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content: Sidebar + Terminal */}
      {!isMinimized && (
        <div className="flex flex-1 overflow-hidden">
          {/* RUN HISTORY SIDEBAR */}
          <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col overflow-y-auto custom-scrollbar">
              {runs.length === 0 ? (
                <div className="p-8 text-center opacity-30">
                   <Clock className="w-8 h-8 mx-auto mb-2" />
                   <p className="text-[10px] uppercase font-bold tracking-tighter">No Runs Found</p>
                </div>
              ) : (
                runs.map(run => {
                  const isActive = run.run_id === runId;
                  const isSuccess = run.status === 'completed';
                  const isError = run.status === 'failed';
                  const isRunning = run.status === 'started' || run.status === 'running' || run.status === 'pending';

                  return (
                    <button 
                      key={run.run_id}
                      onClick={() => onSelectRun(run.run_id)}
                      className={`flex flex-col gap-1 p-3 border-b border-slate-800/50 transition-all ${
                        isActive 
                          ? 'bg-blue-500/10 border-l-4 border-l-blue-500' 
                          : 'hover:bg-slate-800 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-mono truncate ${isActive ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
                          {run.run_id}
                        </span>
                        {isSuccess && <CheckCircle2 size={12} className="text-emerald-500 flex-shrink-0" />}
                        {isError && <XCircle size={12} className="text-red-500 flex-shrink-0" />}
                        {isRunning && <RotateCw size={12} className="text-blue-500 animate-spin flex-shrink-0" />}
                      </div>
                      {run.start_time && (
                        <span className="text-[9px] text-slate-500 flex items-center gap-1 font-medium italic">
                          <Clock size={10} />
                          {new Date(run.start_time * 1000).toLocaleString(undefined, { 
                            hour: '2-digit', minute: '2-digit', second: '2-digit' 
                          })}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
          </div>

          {/* Tool Sub-menu Sidebar */}
          {activePipelineId !== 'GLOBAL' && (
            <div className="w-48 bg-slate-900/50 border-r border-slate-800 flex flex-col overflow-y-auto custom-scrollbar">
              <div className="px-3 py-2 text-xs font-black text-slate-500 uppercase border-b border-slate-800 flex items-center gap-2">
                <List className="w-3 h-3" />
                Step Filters
              </div>
              <button 
                onClick={() => setActiveToolId(null)}
                className={`flex items-center gap-2 px-3 py-2 text-xs transition-colors border-l-4 ${
                  activeToolId === null 
                    ? 'text-blue-400 border-blue-500 bg-blue-500/5' 
                    : 'text-slate-400 border-transparent hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                All Pipeline Logs
              </button>
              {toolsForSelectedPipeline.map(toolId => (
                <button 
                  key={toolId}
                  onClick={() => setActiveToolId(toolId)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs transition-colors border-l-4 truncate ${
                    activeToolId === toolId 
                      ? 'text-blue-400 border-blue-500 bg-blue-500/5' 
                      : 'text-slate-400 border-transparent hover:bg-slate-800 hover:text-slate-200'
                  }`}
                  title={toolId}
                >
                  <TerminalSquare className="w-3 h-3 flex-shrink-0" />
                  {toolId.split('-').pop()}
                </button>
              ))}
            </div>
          )}

          {/* Terminal Area */}
          <div ref={terminalRef} className="flex-1 log-terminal custom-scrollbar font-grotesk">
            {filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
                <Terminal className="w-8 h-8 opacity-20" />
                <p className="text-xs italic">Awaiting logs for {activePipelineId === 'GLOBAL' ? 'workflow' : 'selected steps'}...</p>
              </div>
            ) : (
              filteredLogs.map((log, i) => (
                <div key={i} className="mb-0.5 leading-relaxed group">
                  <span className="text-slate-500 mr-3 text-xs">
                    {new Date(log.timestamp * 1000).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                  <span className={`font-bold mr-2 text-xs ${
                    log.level === 'ERROR' ? 'text-red-400' : 
                    log.level === 'WARNING' ? 'text-yellow-400' : 
                    log.level === 'TOOL' ? 'text-blue-400' : 'text-slate-400'
                  }`}>
                    [{log.level}]
                  </span>
                  {log.context.tool_id && (activePipelineId === 'GLOBAL' || !activeToolId) && (
                    <span className="text-blue-500/70 mr-2 text-xs font-mono">
                      [{log.context.tool_id.split('-').pop()}]
                    </span>
                  )}
                  <span className={log.level === 'ERROR' ? 'text-red-200' : 'text-slate-200'}>
                    {typeof log.message === 'string' ? log.message : JSON.stringify(log.message)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
