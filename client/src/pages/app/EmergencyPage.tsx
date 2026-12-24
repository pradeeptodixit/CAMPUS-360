import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, PhoneCall, Plus, ShieldAlert } from 'lucide-react';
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
import { formatDateTime } from '../../utils/format';

interface AlertItem {
  _id: string;
  title: string;
  message: string;
  severity: 'INFO' | 'ADVISORY' | 'URGENT' | 'CRITICAL';
  instructions: string[];
  contacts: { label: string; phone: string; note?: string }[];
  acknowledgedBy: string[];
  createdAt: string;
}

export const EmergencyPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isAdmin = user && ['ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', severity: 'ADVISORY', instructions: '' });

  const load = async () => {
    const res = await api.get<AlertItem[]>('/emergency');
    setAlerts(res.data);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAck = async (id: string) => {
    await api.post(`/emergency/${id}/acknowledge`);
    notify('Acknowledgment recorded', 'success');
    load();
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/emergency', {
        title: form.title,
        message: form.message,
        severity: form.severity,
        instructions: form.instructions.split('\n').map((s) => s.trim()).filter(Boolean),
        contacts: [],
      });
      notify('Official notice published', 'success');
      setCreateOpen(false);
      setForm({ title: '', message: '', severity: 'ADVISORY', instructions: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const sevTone = (s: string) =>
    s === 'CRITICAL' ? 'rose' : s === 'URGENT' ? 'amber' : s === 'ADVISORY' ? 'cyan' : 'blue';

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Campus Emergency Information Centre"
        title="Official Notices & Safety Advisories"
        subtitle="Administrator-verified notices, emergency protocols, and acknowledgment tracking. Demonstration contacts are clearly marked."
        actions={
          isAdmin && (
            <Button size="sm" variant="danger" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Publish Official Notice
            </Button>
          )
        }
      />

      <div className="space-y-4">
        {alerts.map((alert) => {
          const acked = user ? alert.acknowledgedBy.includes(user._id) : false;
          return (
            <Card key={alert._id} className="p-6 space-y-4 border-amber-500/25">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge tone={sevTone(alert.severity)}>
                      <ShieldAlert className="w-3 h-3" /> {alert.severity}
                    </Badge>
                    <span className="text-xs text-slate-500">{formatDateTime(alert.createdAt)}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-white">{alert.title}</h2>
                </div>
                {acked ? (
                  <Badge tone="emerald"><CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged ({alert.acknowledgedBy.length})</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => handleAck(alert._id)}>
                    Acknowledge Notice
                  </Button>
                )}
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{alert.message}</p>

              {alert.instructions.length > 0 && (
                <div className="p-4 rounded-xl border border-slate-800 bg-[#0b1220]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Official Instructions</p>
                  <ul className="space-y-1 text-xs text-slate-200 list-disc list-inside">
                    {alert.instructions.map((ins) => <li key={ins}>{ins}</li>)}
                  </ul>
                </div>
              )}

              {alert.contacts.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {alert.contacts.map((c) => (
                    <div key={c.label} className="px-3.5 py-2 rounded-xl border border-slate-800 bg-[#0b1220] text-xs">
                      <p className="font-semibold text-white flex items-center gap-1.5">
                        <PhoneCall className="w-3.5 h-3.5 text-sky-400" /> {c.label}
                      </p>
                      <p className="text-sky-300 font-mono mt-0.5">{c.phone}</p>
                      {c.note && <p className="text-[10px] text-slate-500">{c.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Official Notice">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div>
            <Label>Severity</Label>
            <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
              {['INFO', 'ADVISORY', 'URGENT', 'CRITICAL'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </div>
          <div><Label>Message</Label><Textarea required rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          <div><Label>Instructions (one per line)</Label><Textarea rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></div>
          <Button type="submit" className="w-full" variant="danger">Broadcast Official Notice</Button>
        </form>
      </Modal>
    </div>
  );
};
