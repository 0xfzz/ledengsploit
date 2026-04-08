import { useState, type FormEvent } from 'react';
import { apiUrl } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Label } from '../../components/ui/Label';
import { Input } from '../../components/ui/Input';
import { TextArea } from '../../components/ui/TextArea';

type CreateWorkflowModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
};

export function CreateWorkflowModal({ open, onClose, onCreated }: CreateWorkflowModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  if (!open) return null;

  const slugPreview = name.toLowerCase().replace(/\s+/g, '_');

  const handleCreate = async () => {
    if (!name.trim()) return;

    const id = slugPreview;
    const newWorkflow = {
      id,
      name: name.trim(),
      description: description.trim(),
      pipelines: [],
      edges: [],
    };

    try {
      const res = await fetch(apiUrl('/workflows'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newWorkflow),
      });
      if (res.ok) {
        onCreated(id);
        setName('');
        setDescription('');
      }
    } catch (err) {
      console.error('Failed to create workflow:', err);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleCreate();
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border-2 bg-white overflow-hidden"
        style={{ borderColor: 'rgba(9, 105, 218, 0.20)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-wf-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="create-wf-title" className="m-0 text-lg font-bold text-slate-900">
            Create New Workflow
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </Button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="flex flex-col gap-5 px-6 py-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="wf-name">Workflow Name</Label>
              <Input
                id="wf-name"
                autoFocus
                placeholder="e.g. External Infrastructure Scan"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p className="m-0 text-xs font-bold text-slate-400 uppercase">ID will be generated as: {slugPreview || '…'}</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="wf-desc">Description</Label>
              <TextArea
                id="wf-desc"
                placeholder="Describe the purpose of this pipeline..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4 bg-slate-50/50">
            <Button
              variant="ghost"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
            >
              Create & Open
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
