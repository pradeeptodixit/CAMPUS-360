import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Plus } from 'lucide-react';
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
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { DAY_NAMES_FULL, formatDate, formatMinutes } from '../../utils/format';

interface ScheduleItem {
  _id: string;
  title: string;
  sessionType: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  semester: number;
  section: string;
  roomId?: { _id: string; code: string; name: string; building: string };
  facultyId?: { _id: string; fullName: string };
  departmentId?: { _id: string; code: string };
}

interface ConflictCheckResult {
  conflicts: { type: string; existingTitle: string; reason: string }[];
  suggestions: { dayOfWeek: number; startMinutes: number; endMinutes: number; label: string }[];
}

export const TimetablePage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStaff = user && ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [tab, setTab] = useState('weekly');
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [deadlines, setDeadlines] = useState<{ id: string; type: string; title: string; subtitle: string; dueDate: string }[]>([]);
  const [rooms, setRooms] = useState<{ _id: string; code: string; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ _id: string; code: string; name: string }[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [conflictCheck, setConflictCheck] = useState<ConflictCheckResult | null>(null);

  const [form, setForm] = useState({
    title: '',
    departmentId: '',
    roomId: '',
    facultyId: user?._id || '',
    sessionType: 'LECTURE',
    dayOfWeek: '1',
    startTime: '09:00',
    endTime: '10:00',
    semester: '6',
    section: 'A',
  });

  const toMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const loadData = async () => {
    try {
      const [sRes, dRes, rRes, deptRes] = await Promise.all([
        api.get<ScheduleItem[]>('/schedules'),
        api.get<typeof deadlines>('/deadlines'),
        api.get<typeof rooms>('/rooms'),
        api.get<typeof departments>('/departments'),
      ]);
      setSchedules(sRes.data);
      setDeadlines(dRes.data);
      setRooms(rRes.data);
      setDepartments(deptRes.data);
      setForm((p) => ({
        ...p,
        roomId: p.roomId || rRes.data[0]?._id || '',
        departmentId: p.departmentId || deptRes.data[0]?._id || '',
        facultyId: p.facultyId || user?._id || '',
      }));
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkConflicts = async () => {
    try {
      const res = await api.post<ConflictCheckResult>('/schedules/check-conflicts', {
        departmentId: form.departmentId,
        roomId: form.roomId,
        facultyId: form.facultyId,
        dayOfWeek: Number(form.dayOfWeek),
        startMinutes: toMinutes(form.startTime),
        endMinutes: toMinutes(form.endTime),
        semester: Number(form.semester),
        section: form.section,
      });
      setConflictCheck(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/schedules', {
        title: form.title,
        departmentId: form.departmentId,
        roomId: form.roomId,
        facultyId: form.facultyId,
        sessionType: form.sessionType,
        dayOfWeek: Number(form.dayOfWeek),
        startMinutes: toMinutes(form.startTime),
        endMinutes: toMinutes(form.endTime),
        semester: Number(form.semester),
        section: form.section,
      });
      notify('Session scheduled with zero conflicts', 'success');
      setModalOpen(false);
      setConflictCheck(null);
      loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
      await checkConflicts();
    }
  };

  const weekDays = [1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 03 · Deterministic Scheduling Engine"
        title="Smart Timetable & Deadlines"
        subtitle="Real-time overlap detection across rooms, faculty, and student sections with automated alternative slot suggestions."
        actions={
          isStaff && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Schedule Session
            </Button>
          )
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'weekly', label: 'Weekly Timetable', count: schedules.length },
          { id: 'deadlines', label: 'Unified Deadline Engine', count: deadlines.length },
        ]}
      />

      {tab === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {weekDays.map((day) => {
            const items = schedules.filter((s) => s.dayOfWeek === day);
            return (
              <Card key={day} className="p-4">
                <h2 className="text-sm font-semibold text-white pb-2 mb-3 border-b border-slate-800 flex items-center justify-between">
                  {DAY_NAMES_FULL[day]}
                  <Badge tone="slate">{items.length}</Badge>
                </h2>
                {items.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No scheduled sessions</p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item) => (
                      <div key={item._id} className="p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-sky-400">
                            {formatMinutes(item.startMinutes)}–{formatMinutes(item.endMinutes)}
                          </span>
                          <Badge tone={item.sessionType === 'LAB' ? 'violet' : 'blue'}>{item.sessionType}</Badge>
                        </div>
                        <p className="text-sm font-medium text-white mt-1.5">{item.title}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {item.roomId?.code} ({item.roomId?.building}) · {item.facultyId?.fullName}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'deadlines' && (
        <div className="space-y-3">
          {deadlines.length === 0 ? (
            <EmptyState title="No Upcoming Deadlines" description="Assignment, event, and project milestone deadlines consolidate here automatically." />
          ) : (
            deadlines.map((d) => (
              <Card key={d.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CalendarClock className="w-5 h-5 text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <Badge tone={d.type === 'ASSIGNMENT' ? 'amber' : d.type === 'EVENT_REGISTRATION' ? 'cyan' : 'violet'}>
                      {d.type.replace('_', ' ')}
                    </Badge>
                    <p className="text-sm font-semibold text-white mt-1">{d.title}</p>
                    <p className="text-xs text-slate-400">{d.subtitle}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-200 whitespace-nowrap">{formatDate(d.dueDate)}</span>
              </Card>
            ))
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Session & Verify Conflicts">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <Label>Session Title</Label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="CS301: Distributed Systems Lecture" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Department</Label>
              <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                {departments.map((d) => <option key={d._id} value={d._id}>{d.code}</option>)}
              </Select>
            </div>
            <div>
              <Label>Room</Label>
              <Select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
                {rooms.map((r) => <option key={r._id} value={r._id}>{r.code} — {r.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Day</Label>
              <Select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                {weekDays.map((d) => <option key={d} value={d}>{DAY_NAMES_FULL[d]}</option>)}
              </Select>
            </div>
            <div><Label>Start</Label><Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></div>
            <div><Label>End</Label><Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={checkConflicts} className="flex-1">
              Check Conflicts
            </Button>
            <Button type="submit" className="flex-1">Save Session</Button>
          </div>

          {conflictCheck && (
            <div className="mt-3 p-3 rounded-xl border border-slate-800 bg-[#0b1220] space-y-2">
              {conflictCheck.conflicts.length === 0 ? (
                <p className="text-xs text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Slot is conflict-free across room, faculty, and section.
                </p>
              ) : (
                <>
                  <p className="text-xs text-amber-400 font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> {conflictCheck.conflicts.length} Conflict(s) Detected
                  </p>
                  {conflictCheck.conflicts.map((c, idx) => (
                    <p key={idx} className="text-xs text-slate-300">• {c.reason}</p>
                  ))}
                  {conflictCheck.suggestions.length > 0 && (
                    <div className="pt-2 border-t border-slate-800">
                      <p className="text-[11px] text-slate-400 mb-1.5">Suggested Available Slots (click to apply):</p>
                      <div className="flex flex-wrap gap-1.5">
                        {conflictCheck.suggestions.map((sg) => (
                          <button
                            key={sg.label}
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                dayOfWeek: String(sg.dayOfWeek),
                                startTime: formatMinutes(sg.startMinutes),
                                endTime: formatMinutes(sg.endMinutes),
                              }))
                            }
                            className="text-[11px] px-2 py-1 rounded border border-sky-500/40 text-sky-300 hover:bg-sky-500/15 cursor-pointer"
                          >
                            {sg.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};
