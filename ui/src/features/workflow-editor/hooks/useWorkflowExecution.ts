import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { apiUrl } from '../../../lib/api';

export function useWorkflowExecution(
  workflowId: string | undefined, 
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
) {
  const [isRunning, setIsRunning] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [orchestrationStats, setOrchestrationStats] = useState<any>(null);
  const [nodeStatus, setNodeStatus] = useState<Record<string, 'pending' | 'running' | 'success' | 'error'>>({});

  const handleExecuteRun = useCallback(async () => {
    if (!workflowId) return;
    
    setIsRunning(true);
    setNodeStatus({});
    
    try {
      const res = await fetch(apiUrl(`/workflows/${workflowId}/execute`), { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        showToast(errData.detail || 'Failed to start execution', 'error');
        setIsRunning(false);
        return;
      }
      const data = await res.json();
      setActiveRunId(data.run_id);
    } catch (err) { 
        console.error('Execution failed:', err); 
        showToast('Failed to execute workflow', 'error'); 
        setIsRunning(false); 
    }
  }, [workflowId, showToast]);

  const intervalRef = useRef<any>(null);

  useEffect(() => {
    if (!activeRunId || !workflowId) return;
    
    let isMounted = true;
    let pollCount = 0;

    const pollStatus = async () => {
      if (!isMounted) return;
      try {
        const res = await fetch(apiUrl(`/workflows/${workflowId}/runs/${activeRunId}/status`));
        const data = await res.json();
        
        if (!isMounted) return;
        
        setNodeStatus(data.node_status || {});
        if (data.orchestration_stats) {
            setOrchestrationStats(data.orchestration_stats);
        }
        
        if (data.status === 'completed' || data.status === 'failed') {
          setIsRunning(false);
          // Only show toast if it didn't complete instantly (meaning it was a historical run we just selected)
          if (pollCount > 0) {
              showToast(`Workflow execution ${data.status}!`, data.status === 'completed' ? 'success' : 'error');
          }
          return; // Stop polling naturally
        }
        
        // Schedule next poll
        pollCount++;
        intervalRef.current = setTimeout(pollStatus, 2000);
        
      } catch (e) { 
          console.error('Poll error', e); 
          if (isMounted) intervalRef.current = setTimeout(pollStatus, 2000);
      }
    };

    // Start polling
    pollStatus();
    
    return () => {
        isMounted = false;
        if (intervalRef.current) clearTimeout(intervalRef.current);
    };
  }, [activeRunId, workflowId, showToast]);

  const derivedStatus = useMemo<'running' | 'error' | 'success' | 'ready'>(() => {
    if (isRunning) return 'running';
    if (Object.values(nodeStatus).some(s => s === 'error')) return 'error';
    if (Object.values(nodeStatus).some(s => s === 'success')) return 'success';
    return 'ready';
  }, [isRunning, nodeStatus]);

  return {
    isRunning,
    activeRunId,
    orchestrationStats,
    nodeStatus,
    derivedStatus,
    handleExecuteRun,
    setNodeStatus,
    setIsRunning,
    setActiveRunId,
  };
}
