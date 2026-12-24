import { useEffect, useState, type FormEvent } from 'react';
import { Lightbulb, Plus, ThumbsUp } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface IdeaItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  votes: string[];
  status: string;
  adminResponse?: string;
  authorId?: { fullName: string; role: string };
}

export const FeedbackPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isAdmin = user && ['DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', category: 'SERVICES' });

  const load = async () => {
    const res = await api.get<IdeaItem[]>('/feedback');
    setIdeas(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/feedback', form);
      notify('Improvement idea submitted!', 'success');
      setModalOpen(false);
      setForm({ title: '', description: '', category: 'SERVICES' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleVote = async (id: string) => {
    await api.post(`/feedback/${id}/vote`);
    load();
  };

  const handleStatus = async (id: string, status: string) => {
    await api.patch(`/feedback/${id}/review`, { status });
    notify(`Marked ${status}`, 'info');
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Campus Feedback & Improvement Lab"
        title="Propose, Vote & Track Campus Improvements"
        subtitle="Community-driven improvement proposals with duplicate-vote protection and transparent administrative review status."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Submit Idea
          </Button>
        }
      />

      <div className="space-y-3">
        {ideas.map((idea) => (
          <Card key={idea._id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="blue">{idea.category}</Badge>
                <Badge tone={idea.status === 'IMPLEMENTED' ? 'emerald' : idea.status === 'PLANNED' ? 'cyan' : 'amber'}>
                  {idea.status.replace('_', ' ')}
                </Badge>
              </div>
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[#e6cca0]" /> {idea.title}
              </h3>
              <p className="text-xs text-slate-400">{idea.description}</p>
              {idea.adminResponse && (
                <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-1.5 mt-2">
                  Admin Note: {idea.adminResponse}
                </p>
              )}
              {isAdmin && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {['UNDER_REVIEW', 'PLANNED', 'IN_PROGRESS', 'IMPLEMENTED'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatus(idea._id, st)}
                      className="text-[11px] px-2 py-0.5 rounded border border-slate-700 text-slate-300 hover:border-blue-500/50 cursor-pointer"
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => handleVote(idea._id)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-[#0b1220] hover:border-blue-500/50 text-sm text-white cursor-pointer"
            >
              <ThumbsUp className="w-4 h-4 text-sky-400" />
              {idea.votes.length}
            </button>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Propose Campus Improvement">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div>
            <Label>Category</Label>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['ACADEMICS', 'INFRASTRUCTURE', 'TECHNOLOGY', 'EVENTS', 'SERVICES', 'WELLBEING'].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <div><Label>Description</Label><Textarea required minLength={10} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <Button type="submit" className="w-full">Submit Suggestion</Button>
        </form>
      </Modal>
    </div>
  );
};
