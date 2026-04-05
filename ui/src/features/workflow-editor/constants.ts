import { TOOL_REGISTRY_FALLBACK } from './toolCatalog';

export const defaultEdgeOptions = {
  zIndex: 10000,
  type: 'smoothstep' as const,
};

export const stageTypes = [
  { id: 'pipeline', name: 'Standard Pipeline', color: '#58a6ff' },
  { id: 'pre_processor_pipeline', name: 'Pre-Processor', color: '#bc8cff' },
  { id: 'post_processor_pipeline', name: 'Post-Processor', color: '#79c0ff' },
];

export type BackupTool = (typeof TOOL_REGISTRY_FALLBACK)[number];

/** Sidebar + offline tool resolution; IDs align with API `tool_id` where possible. */
export const availableToolsBackup = TOOL_REGISTRY_FALLBACK;
