import { TOOL_REGISTRY_FALLBACK } from './toolCatalog';

export const defaultEdgeOptions = {
  zIndex: 10000,
  type: 'smoothstep' as const,
  style: {
    stroke: '#2563eb', // primary blue
    strokeWidth: 3,
    strokeDasharray: '6 6',
    opacity: 0.8,
  },
};

export const stageTypes = [
  { id: 'pipeline', name: 'Standard Pipeline', color: '#3b82f6' },
  { id: 'pre_processor_pipeline', name: 'Pre-Processor', color: '#6366f1' },
  { id: 'post_processor_pipeline', name: 'Post-Processor', color: '#8b5cf6' },
];

export type BackupTool = (typeof TOOL_REGISTRY_FALLBACK)[number];

/** Sidebar + offline tool resolution; IDs align with API `tool_id` where possible. */
export const availableToolsBackup = TOOL_REGISTRY_FALLBACK;
