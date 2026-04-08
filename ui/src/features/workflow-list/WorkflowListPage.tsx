import { Plus, ArrowRight, Layout } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl } from '../../lib/api';
import { TopBar } from '../../components/layout/TopBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { SearchBar } from '../../components/ui/SearchBar';
import { CreateWorkflowModal } from './CreateWorkflowModal';

interface Workflow {
  id: string;
  name: string;
  description?: string;
  updated_at?: number;
  created_at?: number;
  pipelines: { type: string }[];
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
      wf.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      wf.description?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f8fafc]">
      <TopBar
        centerContent={
          <SearchBar
            containerClassName="max-w-xl"
            placeholder="Search workflows..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        }
        actionsContent={
          <Button
            leftIcon={<Plus size={18} />}
            variant="primary"
            onClick={() => setIsCreating(true)}
          >
            New Workflow
          </Button>
        }
      />

      <main className="min-h-0 flex-1 overflow-y-auto px-8 py-12 md:px-14">
        <div className="mx-auto mb-14 max-w-7xl">
          <h1 className="m-0 text-3xl font-black text-slate-900">Workflow Dashboard</h1>
          <p className="m-0 mt-3 max-w-2xl text-base leading-relaxed text-slate-500">
            Manage and monitor your security orchestration pipelines from a single architectural view.
          </p>
        </div>

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkflows.map((wf) => (
            <Card
              key={wf.id}
              hoverable
              className="group flex flex-col p-7 text-left"
              onClick={() => navigate(`/workflow/${wf.id}`)}
            >
              <div className="mb-6 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Badge variant="primary">
                    Managed Workflow
                  </Badge>
                  <ArrowRight size={18} className="translate-x-[-10px] text-slate-300 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                </div>
                <h3 className="m-0 text-xl font-bold text-slate-900 group-hover:text-primary transition-colors">
                  {wf.name}
                </h3>
              </div>
              
              <p className="m-0 mb-8 flex-1 text-sm leading-relaxed text-slate-500 line-clamp-2">
                {wf.description || 'No description provided for this operational pipeline.'}
              </p>

              <div className="flex items-center justify-between border-t border-slate-100 pt-6">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-extrabold uppercase text-slate-400">Stages</span>
                    <span className="text-sm font-bold text-slate-700">{wf.pipelines?.length || 0} Components</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-500">
                  <Layout size={14} className="opacity-60" />
                  View Logic
                </div>
              </div>
            </Card>
          ))}

          {filteredWorkflows.length === 0 && !isCreating && (
            <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white px-8 py-20 text-center">
              <Layout size={48} className="mb-4 text-slate-300" />
              <h3 className="m-0 text-xl font-bold text-slate-900">No workflows found</h3>
              <p className="mt-2 max-w-sm text-slate-500">
                Create your first automated pentest pipeline to get started with orchestration.
              </p>
              <Button
                variant="primary"
                size="lg"
                leftIcon={<Plus size={20} />}
                onClick={() => setIsCreating(true)}
                className="mt-8"
              >
                Create New Workflow
              </Button>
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
