import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Layout, ArrowRight, Database, Activity, Shield } from 'lucide-react';
import { apiUrl } from '../../lib/api';
import { CreateWorkflowModal } from './CreateWorkflowModal';

interface Workflow {
  id: string;
  name: string;
  pipelines: unknown[];
}

export default function WorkflowListPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetch(apiUrl('/workflows'))
      .then((res) => res.json())
      .then((data: Workflow[]) => setWorkflows(data))
      .catch((err) => console.error('Failed to fetch workflows:', err));
  }, []);

  const filteredWorkflows = workflows.filter(
    (wf) =>
      wf.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      wf.id.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 md:px-10">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-primary">
            <Shield size={24} />
          </div>
          <div>
            <h1 className="m-0 text-xl font-bold tracking-tight text-slate-900 md:text-2xl">
              Interactive Pentest Pipeline
            </h1>
            <p className="m-0 mt-0.5 text-sm text-slate-500">Orchestrate your security operations</p>
          </div>
        </div>
        <button
          type="button"
          className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover"
          onClick={() => setIsCreating(true)}
        >
          <Plus size={18} />
          New Workflow
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-6 py-8 md:px-10">
        <div className="mx-auto mb-8 max-w-6xl">
          <div className="relative max-w-md">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm outline-none ring-primary placeholder:text-slate-400 focus:ring-2"
              placeholder="Search workflows..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkflows.map((wf) => (
            <button
              key={wf.id}
              type="button"
              className="flex cursor-pointer flex-col rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:border-primary hover:shadow-md"
              onClick={() => navigate(`/workflow/${wf.id}`)}
            >
              <div className="mb-4 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-primary">
                  <Layout size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="m-0 truncate text-base font-semibold text-slate-900">{wf.name}</h3>
                  <code className="mt-1 block truncate text-xs text-slate-500">{wf.id}</code>
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-500">
                <div className="flex items-center gap-1.5">
                  <Activity size={14} />
                  <span>{wf.pipelines.length} Stages</span>
                </div>
                <div className="flex items-center gap-1 font-medium text-primary">
                  <span>Open</span>
                  <ArrowRight size={14} />
                </div>
              </div>
            </button>
          ))}

          {filteredWorkflows.length === 0 && !isCreating && (
            <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-8 py-16 text-center">
              <Database size={48} className="mb-4 text-slate-300" />
              <h3 className="m-0 text-lg font-semibold text-slate-800">No workflows found</h3>
              <p className="mt-2 max-w-sm text-sm text-slate-500">
                Create your first automated pentest pipeline to get started.
              </p>
              <button
                type="button"
                className="mt-6 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                onClick={() => setIsCreating(true)}
              >
                Create Workflow
              </button>
            </div>
          )}
        </div>
      </main>

      <CreateWorkflowModal
        open={isCreating}
        onClose={() => setIsCreating(false)}
        onCreated={(id) => {
          setIsCreating(false);
          navigate(`/workflow/${id}`);
        }}
      />
    </div>
  );
}
