import { useState, useCallback } from 'react';
import type { ToastItem } from '../components/ToastStack';

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).slice(2, 11);
    setToasts((prev) => [...prev, { id, message, type }]);
    
    // Auto-remove logic
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      setTimeout(() => { 
          setToasts((prev) => prev.filter((t) => t.id !== id)); 
      }, 300);
    }, 4000);
  }, []);

  return {
    toasts,
    showToast
  };
}
