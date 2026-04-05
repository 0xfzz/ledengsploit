/** Matches backend `tool_id` values (see core/config.py + tools/*). */

export type ToolCatalogEntry = {
  id: string;
  name: string;
  category: string;
  iconName: string;
  input_types: string[];
  output_types: string[];
};

export const TOOL_REGISTRY_FALLBACK: ToolCatalogEntry[] = [
  {
    id: 'core.preprocess.target_loader',
    name: 'target_loader',
    category: 'preprocessor',
    iconName: 'database',
    input_types: ['raw_input'],
    output_types: ['domain', 'url', 'ip'],
  },
  {
    id: 'core.recon.subfinder',
    name: 'subfinder',
    category: 'recon',
    iconName: 'search',
    input_types: ['domain'],
    output_types: ['subdomain'],
  },
  {
    id: 'core.utils.httpx',
    name: 'httpx',
    category: 'recon',
    iconName: 'activity',
    input_types: ['subdomain'],
    output_types: ['url', 'status_code'],
  },
  {
    id: 'core.exploit.nuclei',
    name: 'nuclei',
    category: 'scanner',
    iconName: 'shield',
    input_types: ['url'],
    output_types: ['vulnerability', 'severity'],
  },
  {
    id: 'core.postprocess.formatter',
    name: 'formatter',
    category: 'postprocess',
    iconName: 'terminal',
    input_types: ['*'],
    output_types: ['report'],
  },
  { id: 'core.recon.katana', name: 'katana', category: 'crawler', iconName: 'layers', input_types: [], output_types: [] },
  { id: 'core.scanner.nmap', name: 'nmap', category: 'scanner', iconName: 'cpu', input_types: [], output_types: [] },
];

export function findToolDefinition(
  catalog: ToolCatalogEntry[],
  toolRef: string,
): ToolCatalogEntry | undefined {
  if (!toolRef) return undefined;

  const exact = catalog.find((t) => t.id === toolRef);
  if (exact) return exact;

  const refShort = toolRef.includes('.') ? toolRef.split('.').pop()! : toolRef;

  return catalog.find((t) => {
    if (t.id === toolRef) return true;
    if (t.id.endsWith(`.${toolRef}`)) return true;
    if (toolRef.endsWith(`.${t.id}`)) return true;
    const idShort = t.id.split('.').pop();
    if (idShort === refShort) return true;
    if (toolRef.endsWith(`.${idShort}`)) return true;
    return false;
  });
}

/** Fill missing I/O types on a tool node from the catalog (visual editor / subflow). */
export function mergeToolIoFromCatalog(
  catalog: ToolCatalogEntry[],
  toolRef: string | undefined,
  existingIn?: string[] | null,
  existingOut?: string[] | null,
): { input_types: string[]; output_types: string[] } {
  const def = findToolDefinition(catalog, toolRef || '');
  const input_types =
    existingIn && existingIn.length > 0 ? existingIn : (def?.input_types ?? []);
  const output_types =
    existingOut && existingOut.length > 0 ? existingOut : (def?.output_types ?? []);
  return { input_types, output_types };
}

export function computePipelineIoTypes(
  tools: { tool_id?: string }[],
  catalog: ToolCatalogEntry[],
): { input_types: string[]; output_types: string[] } {
  const inTypes = Array.from(
    new Set(
      tools.flatMap((t) => {
        const def = findToolDefinition(catalog, t.tool_id || '');
        return def?.input_types ?? [];
      }),
    ),
  );
  const outTypes = Array.from(
    new Set(
      tools.flatMap((t) => {
        const def = findToolDefinition(catalog, t.tool_id || '');
        return def?.output_types ?? [];
      }),
    ),
  );
  return { input_types: inTypes, output_types: outTypes };
}

/** Prefer API definitions; fill gaps from the static registry (offline / unknown tools). */
export function catalogForLookup(apiTools: ToolCatalogEntry[]): ToolCatalogEntry[] {
  const byId = new Map<string, ToolCatalogEntry>();
  for (const t of apiTools) {
    byId.set(t.id, t);
  }
  for (const t of TOOL_REGISTRY_FALLBACK) {
    if (!byId.has(t.id)) {
      byId.set(t.id, t);
    }
  }
  return Array.from(byId.values());
}
