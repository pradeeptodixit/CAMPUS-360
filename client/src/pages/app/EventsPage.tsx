import { useEffect, useState, type FormEvent } from 'react';
import { Award, CalendarDays, CheckCircle2, Plus, QrCode } from 'lucide-react';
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
  Tabs,
  Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface EventItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  capacity: number;
  registeredCount: number;
  waitlistCount: number;
  status: string;
  creditPoints: number;
  issueCertificate: boolean;
  myRegistration?: { status: string; checkedInAt?: string } | null;
}

interface CertItem {
  _id: string;
  verificationCode: string;
  title: string;
  category: string;
  issuedAt: string;
}

export const EventsPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [certs, setCerts] = useState<CertItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [qrModal, setQrModal] = useState<{ event: EventItem; qrDataUrl: string; qrCode: string } | null>(null);
  const [checkInInput, setCheckInInput] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Workshop',
    venue: 'Seminar Hall T-204',
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    capacity: '80',
    creditPoints: '30',
  });

  const loadData = async () => {
    try {
      const [eRes, cRes] = await Promise.all([
        api.get<EventItem[]>('/events'),
        api.get<CertItem[]>('/certificates/me'),
      ]);
      setEvents(eRes.data);
      setCerts(cRes.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegister = async (eventId: string) => {
    try {
      const res = await api.post<{ status: string }>(`/events/${eventId}/register`);
      notify(
        res.data.status === 'REGISTERED'
          ? 'Seat confirmed! Added to your calendar.'
          : 'Event is full — added to waitlist.',
        'success'
      );
      loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleOpenQr = async (ev: EventItem) => {
    try {
      const res = await api.get<{ qrCode: string; qrDataUrl: string }>(`/events/${ev._id}/qr`);
      setQrModal({ event: ev, ...res.data });
      setCheckInInput(res.data.qrCode);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCheckIn = async () => {
    if (!qrModal) return;
    try {
      await api.post(`/events/${qrModal.event._id}/check-in`, { qrCode: checkInInput.trim() });
      notify('Attendance verified! Digital certificate & campus credits issued.', 'success');
      setQrModal(null);
      loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/events', {
        ...form,
        capacity: Number(form.capacity),
        creditPoints: Number(form.creditPoints),
        issueCertificate: true,
      });
      notify('Event submitted successfully', 'success');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const isStaff = user && ['DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const handleApprove = async (id: string) => {
    try {
      await api.patch(`/events/${id}/approval`, { status: 'APPROVED' });
      notify('Event approved and published', 'success');
      loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 04 · Campus Events & Experience Engine"
        title="Events, QR Check-In & Certificates"
        subtitle="Atomic capacity-safe registration, waitlists, QR attendance verification, and publicly verifiable digital credentials."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> {user?.role === 'STUDENT' ? 'Propose Event' : 'Create Event'}
          </Button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'events', label: 'Campus Events', count: events.length },
          { id: 'certificates', label: 'My Certificates', count: certs.length },
        ]}
      />

      {tab === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {events.map((ev) => {
            const pct = Math.min(100, Math.round((ev.registeredCount / Math.max(1, ev.capacity)) * 100));
            return (
              <Card key={ev._id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Badge tone="blue">{ev.category}</Badge>
                    <Badge tone={ev.status === 'APPROVED' ? 'emerald' : ev.status === 'PENDING_APPROVAL' ? 'amber' : 'slate'}>
                      {ev.status.replace('_', ' ')}
                    </Badge>
                    {ev.issueCertificate && <Badge tone="gold">Certificate</Badge>}
                    <Badge tone="cyan">+{ev.creditPoints} pts</Badge>
                  </div>
                  <h3 className="text-lg font-semibold text-white">{ev.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{ev.description}</p>
                  <p className="text-xs text-slate-300 mt-3">
                    {ev.venue} · {formatDate(ev.startDate)}
                  </p>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>{ev.registeredCount} / {ev.capacity} registered</span>
                      <span>{ev.waitlistCount > 0 ? `${ev.waitlistCount} waitlisted` : `${pct}% full`}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-sky-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  <span className="text-[11px] text-slate-500">Deadline: {formatDate(ev.registrationDeadline)}</span>
                  <div className="flex items-center gap-2">
                    {isStaff && ev.status === 'PENDING_APPROVAL' && (
                      <Button size="sm" variant="gold" onClick={() => handleApprove(ev._id)}>Approve</Button>
                    )}
                    {ev.myRegistration?.status === 'ATTENDED' ? (
                      <Badge tone="emerald"><CheckCircle2 className="w-3 h-3" /> Attended</Badge>
                    ) : ev.myRegistration?.status === 'REGISTERED' ? (
                      <Button size="sm" variant="outline" onClick={() => handleOpenQr(ev)}>
                        <QrCode className="w-3.5 h-3.5" /> QR Check-In
                      </Button>
                    ) : ev.myRegistration?.status === 'WAITLISTED' ? (
                      <Badge tone="amber">Waitlisted</Badge>
                    ) : (
                      ev.status === 'APPROVED' && (
                        <Button size="sm" onClick={() => handleRegister(ev._id)}>
                          {ev.registeredCount >= ev.capacity ? 'Join Waitlist' : 'Register'}
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'certificates' && (
        certs.length === 0 ? (
          <EmptyState title="No Certificates Yet" description="Attend eligible campus events and complete QR check-in to earn verifiable certificates." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certs.map((c) => (
              <Card key={c._id} className="p-5 border-[#d4b06a]/30 bg-gradient-to-br from-[#10182b] to-[#131926]">
                <div className="flex items-center gap-2 text-[#e6cca0] mb-2">
                  <Award className="w-5 h-5" />
                  <span className="text-xs font-semibold uppercase tracking-wider">{c.category}</span>
                </div>
                <h3 className="text-base font-semibold text-white">{c.title}</h3>
                <p className="text-xs text-slate-400 mt-1">Issued {formatDate(c.issuedAt)}</p>
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Verification ID</span>
                  <code className="font-mono text-sky-400">{c.verificationCode}</code>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create / Propose Campus Event">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label>Description</Label><Textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['Technical', 'Workshop', 'Hackathon', 'Seminar', 'Research', 'Career', 'Cultural', 'Sports'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div><Label>Venue</Label><Input required value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label>Start Date</Label><Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div><Label>End Date</Label><Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            <div><Label>Reg. Deadline</Label><Input type="date" required value={form.registrationDeadline} onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Capacity</Label><Input type="number" min={1} required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
            <div><Label>Credit Points</Label><Input type="number" min={0} value={form.creditPoints} onChange={(e) => setForm({ ...form, creditPoints: e.target.value })} /></div>
          </div>
          <Button type="submit" className="w-full"><CalendarDays className="w-4 h-4" /> Submit Event</Button>
        </form>
      </Modal>

      <Modal open={Boolean(qrModal)} onClose={() => setQrModal(null)} title="QR Attendance Verification">
        {qrModal && (
          <div className="text-center space-y-4">
            <img src={qrModal.qrDataUrl} alt="Event check-in QR code" className="mx-auto w-52 h-52 rounded-xl border border-slate-700 bg-white p-2" />
            <p className="text-xs text-slate-400">
              Code: <code className="text-sky-400 font-mono">{qrModal.qrCode}</code>
            </p>
            <Input value={checkInInput} onChange={(e) => setCheckInInput(e.target.value)} placeholder="Enter QR check-in code" />
            <Button className="w-full" onClick={handleCheckIn}>Confirm Check-In &amp; Issue Certificate</Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
