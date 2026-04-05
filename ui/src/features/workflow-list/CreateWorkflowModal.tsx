import { useState, type FormEvent } from 'react';
import { apiUrl } from '../../lib/api';

type CreateWorkflowModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
};

export function CreateWorkflowModal({ open, onClose, onCreated }: CreateWorkflowModalProps) {
  const [name, setName] = useState('');

  if (!open) return null;

  const slugPreview = name.toLowerCase().replace(/\s+/g, '_');

  const handleCreate = async () => {
    if (!name.trim()) return;

    const id = slugPreview;
    const newWorkflow = {
      id,
      name: name.trim(),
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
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
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-xl leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="wf-name" className="text-[0.75rem] font-bold uppercase text-slate-500">
                Workflow Name
              </label>
              <input
                id="wf-name"
                autoFocus
                className="w-full rounded-lg border border-slate-200 bg-[#fcfdfe] px-3 py-2.5 text-[0.9rem] text-slate-900 outline-none ring-primary focus:ring-2"
                placeholder="e.g. External Infrastructure Scan"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p className="m-0 text-[0.8rem] text-slate-500">ID will be generated as: {slugPreview || '…'}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
            <button
              type="button"
              className="cursor-pointer rounded-lg border-0 bg-transparent px-4 py-2 text-[0.85rem] font-medium text-slate-600 hover:bg-slate-100"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg border-0 bg-primary px-4 py-2 text-[0.85rem] font-semibold text-white hover:bg-primary-hover"
            >
              Create & Open
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
