import { BrowserRouter, Routes, Route } from 'react-router-dom';
import WorkflowListPage from '../features/workflow-list/WorkflowListPage';
import WorkflowEditorPage from '../features/workflow-editor/WorkflowEditorPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkflowListPage />} />
        <Route path="/workflow/:workflowId" element={<WorkflowEditorPage />} />
      </Routes>
    </BrowserRouter>
  );
}
