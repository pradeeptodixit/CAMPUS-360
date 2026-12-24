import { useEffect, useState, type FormEvent } from 'react';
import { Flag, MessageSquare, Plus, ThumbsUp } from 'lucide-react';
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
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface DiscussionItem {
  _id: string;
  title: string;
  content: string;
  category: string;
  type: string;
  upvotes: string[];
  commentCount: number;
  isPinned: boolean;
  createdAt: string;
  authorId?: { fullName: string; role: string };
}

export const CommunityPage = () => {
  const { notify } = useToast();
  const [items, setItems] = useState<DiscussionItem[]>([]);
  const [category, setCategory] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<{ discussion: DiscussionItem; comments: { _id: string; content: string; isAnswer: boolean; authorId?: { fullName: string; role: string } }[] } | null>(null);
  const [replyText, setReplyText] = useState('');

  const [form, setForm] = useState({ title: '', content: '', category: 'Programming', type: 'DISCUSSION' });

  const load = async () => {
    try {
      const res = await api.get<DiscussionItem[]>(`/discussions${category ? `?category=${encodeURIComponent(category)}` : ''}`);
      setItems(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/discussions', form);
      notify('Discussion posted to community', 'success');
      setCreateOpen(false);
      setForm({ title: '', content: '', category: 'Programming', type: 'DISCUSSION' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleUpvote = async (id: string) => {
    await api.post(`/discussions/${id}/upvote`);
    load();
  };

  const handleOpenDetail = async (id: string) => {
    const res = await api.get<typeof detail>(`/discussions/${id}`);
    setDetail(res.data);
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !replyText.trim()) return;
    await api.post(`/discussions/${detail.discussion._id}/comments`, { content: replyText });
    setReplyText('');
    handleOpenDetail(detail.discussion._id);
    load();
  };

  const handleReport = async (id: string) => {
    await api.post(`/discussions/${id}/report`);
    notify('Reported for moderation review', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 09 · Campus Community & Knowledge Network"
        title="Discussions, Q&A & Study Groups"
        subtitle="Moderated peer learning across programming, DSA, web engineering, AI, research, and career topics."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New Post
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {['', 'Programming', 'Web Development', 'Data Structures', 'Artificial Intelligence', 'Research', 'Career'].map((cat) => (
          <button
            key={cat || 'all'}
            onClick={() => setCategory(cat)}
            className={`text-xs px-3 py-1.5 rounded-full border cursor-pointer transition-colors ${
              category === cat
                ? 'bg-blue-600/20 border-blue-500/50 text-sky-300'
                : 'border-slate-800 bg-[#0d1424] text-slate-400 hover:text-white'
            }`}
          >
            {cat || 'All Topics'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item._id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.isPinned && <Badge tone="gold">Pinned</Badge>}
                  <Badge tone="blue">{item.category}</Badge>
                  <Badge tone="slate">{item.type.replace('_', ' ')}</Badge>
                </div>
                <button
                  onClick={() => handleOpenDetail(item._id)}
                  className="text-left text-base font-semibold text-white hover:text-sky-300 cursor-pointer block"
                >
                  {item.title}
                </button>
                <p className="text-xs text-slate-400 line-clamp-2">{item.content}</p>
                <p className="text-[11px] text-slate-500 pt-1">
                  Posted by {item.authorId?.fullName} ({item.authorId?.role}) · {formatDate(item.createdAt)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <button
                  onClick={() => handleUpvote(item._id)}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-blue-500/50 text-slate-200 cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" /> {item.upvotes.length}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenDetail(item._id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> {item.commentCount}
                  </button>
                  <button
                    onClick={() => handleReport(item._id)}
                    title="Report content"
                    aria-label="Report post"
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Start Discussion or Question">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['Programming', 'Web Development', 'Data Structures', 'Artificial Intelligence', 'Research', 'Career'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="DISCUSSION">Discussion</option>
                <option value="QUESTION">Question</option>
                <option value="STUDY_GROUP">Study Group</option>
                <option value="RESOURCE_SHARE">Resource Share</option>
              </Select>
            </div>
          </div>
          <div><Label>Content</Label><Textarea required rows={4} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          <Button type="submit" className="w-full">Publish Post</Button>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.discussion.title || ''} maxWidth="max-w-2xl">
        {detail && (
          <div className="space-y-4">
            <p className="text-sm text-slate-300 leading-relaxed">{detail.discussion.content}</p>
            <div className="border-t border-slate-800 pt-4 space-y-2.5">
              {detail.comments.map((c) => (
                <div key={c._id} className={`p-3 rounded-xl border ${c.isAnswer ? 'border-emerald-500/35 bg-emerald-500/5' : 'border-slate-800 bg-[#0b1220]'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-white">{c.authorId?.fullName}</span>
                    {c.isAnswer && <Badge tone="emerald">Verified Answer</Badge>}
                  </div>
                  <p className="text-xs text-slate-300">{c.content}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleReply} className="space-y-2">
              <Textarea rows={2} required value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write a helpful reply..." />
              <Button type="submit" size="sm">Post Reply</Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
