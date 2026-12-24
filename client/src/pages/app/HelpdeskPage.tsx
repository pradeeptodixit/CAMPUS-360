import { useEffect, useState, type FormEvent } from 'react';
import { LifeBuoy, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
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
import { formatDateTime } from '../../utils/format';

interface TicketItem {
  _id: string;
  ticketCode: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  locationLabel: string;
  slaDueAt: string;
  escalated: boolean;
  reporterId?: { fullName: string; institutionalId: string };
}

export const HelpdeskPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStaff = user && ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<{ ticket: TicketItem; comments: { _id: string; content: string; authorId?: { fullName: string; role: string } }[] } | null>(null);
  const [commentText, setCommentText] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'IT_SUPPORT',
    priority: 'MEDIUM',
    locationLabel: 'Turing Academic Block',
  });

  const load = async () => {
    try {
      const res = await api.get<TicketItem[]>('/tickets');
      setTickets(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<TicketItem>('/tickets', form);
      notify(`Ticket ${res.data.ticketCode} submitted`, 'success');
      setCreateOpen(false);
      setForm({ title: '', description: '', category: 'IT_SUPPORT', priority: 'MEDIUM', locationLabel: 'Turing Academic Block' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const openDetail = async (id: string) => {
    const res = await api.get<typeof detail>(`/tickets/${id}`);
    setDetail(res.data);
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await api.patch(`/tickets/${id}/status`, { status });
      notify(`Status updated to ${status}`, 'success');
      openDetail(id);
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || !commentText.trim()) return;
    await api.post(`/tickets/${detail.ticket._id}/comments`, { content: commentText });
    setCommentText('');
    openDetail(detail.ticket._id);
  };

  const priorityTone = (p: string) =>
    p === 'CRITICAL' ? 'rose' : p === 'HIGH' ? 'amber' : p === 'MEDIUM' ? 'blue' : 'slate';

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 10 · Smart Campus Helpdesk"
        title="Service Requests & SLA Tracking"
        subtitle="Department-routed ticketing with priority SLAs, full lifecycle status history, and real-time updates."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New Ticket
          </Button>
        }
      />

      {tickets.length === 0 ? (
        <EmptyState title="No Helpdesk Tickets" description="Submit a service or facility request to begin SLA-tracked resolution." />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <Card key={t._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="text-xs font-mono text-sky-400">{t.ticketCode}</code>
                  <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                  <Badge tone={t.status === 'RESOLVED' || t.status === 'CLOSED' ? 'emerald' : 'cyan'}>
                    {t.status.replace('_', ' ')}
                  </Badge>
                  <Badge tone="slate">{t.category}</Badge>
                </div>
                <h3 className="text-base font-semibold text-white">{t.title}</h3>
                <p className="text-xs text-slate-400">{t.locationLabel} · SLA Target: {formatDateTime(t.slaDueAt)}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => openDetail(t._id)}>
                <LifeBuoy className="w-3.5 h-3.5" /> Inspect
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Submit Campus Helpdesk Ticket">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['INFRASTRUCTURE', 'LABORATORY', 'INTERNET', 'LIBRARY', 'CLASSROOM', 'ADMINISTRATIVE', 'IT_SUPPORT', 'OTHER'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p}>{p}</option>)}
              </Select>
            </div>
          </div>
          <div><Label>Location / Room</Label><Input required value={form.locationLabel} onChange={(e) => setForm({ ...form, locationLabel: e.target.value })} /></div>
          <div><Label>Description</Label><Textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <Button type="submit" className="w-full">Create SLA-Tracked Ticket</Button>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.ticket.ticketCode || ''} subtitle={detail?.ticket.title} maxWidth="max-w-2xl">
        {detail && (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">{detail.ticket.description}</p>
            {isStaff && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                {['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={detail.ticket.status === st ? 'primary' : 'outline'}
                    onClick={() => handleStatusChange(detail.ticket._id, st)}
                  >
                    {st.replace('_', ' ')}
                  </Button>
                ))}
              </div>
            )}
            <div className="space-y-2 border-t border-slate-800 pt-3">
              {detail.comments.map((c) => (
                <div key={c._id} className="p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                  <p className="text-xs font-semibold text-white">{c.authorId?.fullName} ({c.authorId?.role})</p>
                  <p className="text-xs text-slate-300 mt-0.5">{c.content}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleComment} className="flex gap-2">
              <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add update or comment..." />
              <Button type="submit" size="sm">Send</Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
