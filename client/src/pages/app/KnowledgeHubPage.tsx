import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Library, Plus, Search, Sparkles } from 'lucide-react';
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
import { formatDate } from '../../utils/format';

interface KnowledgeDoc {
  _id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  version: number;
  updatedAt: string;
}

export const KnowledgeHubPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStaff = user && ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [search, setSearch] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<{ grounded: boolean; answer: string; sources: { title: string; version: number }[] } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'POLICY', tags: '' });

  const load = async () => {
    const res = await api.get<KnowledgeDoc[]>(`/knowledge${search ? `?q=${encodeURIComponent(search)}` : ''}`);
    setDocs(res.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    try {
      const res = await api.post<typeof answer>('/knowledge/ask', { question });
      setAnswer(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/knowledge', {
        ...form,
        tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
      });
      notify('Knowledge document published', 'success');
      setCreateOpen(false);
      setForm({ title: '', content: '', category: 'POLICY', tags: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 15 · Institutional Knowledge Hub"
        title="Official Policies, Guides & Grounded Assistant"
        subtitle="Versioned repository of institution-approved records. The assistant explicitly flags unavailable information and never fabricates policy."
        actions={
          isStaff && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Publish Document
            </Button>
          )
        }
      />

      {/* Grounded Knowledge Assistant */}
      <Card className="p-5 bg-gradient-to-br from-[#0e172a] to-[#0a1120] border-sky-500/30 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#e6cca0]" />
          <h2 className="text-base font-semibold text-white">Grounded Institutional Assistant</h2>
        </div>
        <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about attendance rules, helpdesk SLA, skill verification..."
          />
          <Button type="submit" className="shrink-0">Ask Hub</Button>
        </form>
        {answer && (
          <div className={`p-4 rounded-xl border text-xs leading-relaxed ${answer.grounded ? 'border-emerald-500/35 bg-emerald-500/5 text-slate-200' : 'border-amber-500/35 bg-amber-500/5 text-amber-200'}`}>
            <Badge tone={answer.grounded ? 'emerald' : 'amber'} className="mb-2">
              {answer.grounded ? 'Grounded in Official Record' : 'No Matching Policy Found'}
            </Badge>
            <p>{answer.answer}</p>
            {answer.sources.length > 0 && (
              <p className="mt-2 text-slate-400">
                Sources: {answer.sources.map((s) => `${s.title} (v${s.version})`).join(', ')}
              </p>
            )}
          </div>
        )}
      </Card>

      <div className="flex gap-2 max-w-md">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search knowledge documents..." />
        <Button variant="secondary" onClick={load}><Search className="w-4 h-4" /></Button>
      </div>

      <div className="space-y-3">
        {docs.map((doc) => (
          <Card key={doc._id} className="p-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{doc.category}</Badge>
              <Badge tone="slate">v{doc.version}</Badge>
              <span className="text-[11px] text-slate-500">Updated {formatDate(doc.updatedAt)}</span>
            </div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-400" />
              {doc.title}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{doc.content}</p>
          </Card>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Institutional Document">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div>
            <Label>Category</Label>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['POLICY', 'REGULATION', 'FAQ', 'GUIDE', 'FORM', 'DEPARTMENT', 'EXAM', 'NOTICE'].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <div><Label>Content</Label><Textarea required minLength={10} rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          <div><Label>Tags (comma-separated)</Label><Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
          <Button type="submit" className="w-full"><Library className="w-4 h-4" /> Publish</Button>
        </form>
      </Modal>
    </div>
  );
};
