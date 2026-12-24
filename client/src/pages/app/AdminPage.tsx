import { useEffect, useState, type FormEvent } from 'react';
import { Award, Building2, CheckCircle2, Plus, ShieldCheck, XCircle } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  PageHeader,
  Tabs,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export const AdminPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isFullAdmin = user && ['ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState<{ _id: string; fullName: string; email: string; role: string; institutionalId: string; isActive: boolean }[]>([]);
  const [departments, setDepartments] = useState<{ _id: string; name: string; code: string; building: string }[]>([]);
  const [pending, setPending] = useState<{
    skills: { _id: string; name: string; evidenceNote?: string; userId?: { fullName: string; institutionalId: string } }[];
    achievements: { _id: string; title: string; userId?: { fullName: string; institutionalId: string } }[];
  }>({ skills: [], achievements: [] });
  const [logs, setLogs] = useState<{ _id: string; action: string; resourceType: string; actorRole?: string; createdAt: string; actorId?: { fullName: string } }[]>([]);
  const [deptModal, setDeptModal] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: '', code: '', building: 'Main Academic Block', description: '' });

  const load = async () => {
    try {
      const [uRes, dRes, pRes] = await Promise.all([
        api.get<typeof users>('/admin/users'),
        api.get<typeof departments>('/departments'),
        api.get<typeof pending>('/passport/pending-verifications'),
      ]);
      setUsers(uRes.data);
      setDepartments(dRes.data);
      setPending(pRes.data);
      if (isFullAdmin) {
        const lRes = await api.get<typeof logs>('/admin/audit-logs');
        setLogs(lRes.data);
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateDept = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/departments', deptForm);
      notify('Department created', 'success');
      setDeptModal(false);
      setDeptForm({ name: '', code: '', building: 'Main Academic Block', description: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleVerifySkill = async (id: string, status: 'VERIFIED' | 'REJECTED') => {
    await api.patch(`/passport/skills/${id}/verify`, { verificationStatus: status });
    notify(`Skill marked ${status}`, 'success');
    load();
  };

  const handleVerifyAch = async (id: string, status: 'VERIFIED' | 'REJECTED') => {
    await api.patch(`/passport/achievements/${id}/verify`, { verificationStatus: status });
    notify(`Achievement marked ${status}`, 'success');
    load();
  };

  const handleToggleUserActive = async (id: string, isActive: boolean) => {
    await api.patch(`/admin/users/${id}`, { isActive: !isActive });
    notify('User account status updated', 'info');
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Institutional Governance & Security"
        title="Administration Console"
        subtitle="Manage users, departments, Skill Passport verifications, and immutable audit logs."
        actions={
          isFullAdmin && (
            <Button size="sm" onClick={() => setDeptModal(true)}>
              <Plus className="w-4 h-4" /> New Department
            </Button>
          )
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users & Roles', count: users.length },
          { id: 'departments', label: 'Departments', count: departments.length },
          { id: 'verifications', label: 'Passport Verifications', count: pending.skills.length + pending.achievements.length },
          ...(isFullAdmin ? [{ id: 'audit', label: 'Audit Logs', count: logs.length }] : []),
        ]}
      />

      {tab === 'users' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-400 bg-[#0b1220] border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  {isFullAdmin && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-sky-400">{u.institutionalId}</td>
                    <td className="px-4 py-3"><Badge tone="blue">{u.role}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={u.isActive ? 'emerald' : 'rose'}>{u.isActive ? 'Active' : 'Disabled'}</Badge></td>
                    {isFullAdmin && (
                      <td className="px-4 py-3 text-right">
                        {u._id !== user?._id && (
                          <Button size="sm" variant="ghost" onClick={() => handleToggleUserActive(u._id, u.isActive)}>
                            {u.isActive ? 'Disable' : 'Activate'}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'departments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {departments.map((d) => (
            <Card key={d._id} className="p-5">
              <div className="flex items-center gap-2 text-sky-400 mb-2">
                <Building2 className="w-4 h-4" />
                <Badge tone="cyan">{d.code}</Badge>
              </div>
              <h3 className="text-base font-semibold text-white">{d.name}</h3>
              <p className="text-xs text-slate-400 mt-1">{d.building}</p>
            </Card>
          ))}
        </div>
      )}

      {tab === 'verifications' && (
        <div className="space-y-4">
          {pending.skills.map((s) => (
            <Card key={s._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge tone="amber">Skill Evidence</Badge>
                <p className="text-sm font-semibold text-white mt-1">{s.name} — {s.userId?.fullName}</p>
                {s.evidenceNote && <p className="text-xs text-slate-400">{s.evidenceNote}</p>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => handleVerifySkill(s._id, 'VERIFIED')}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                </Button>
                <Button size="sm" variant="danger" onClick={() => handleVerifySkill(s._id, 'REJECTED')}>
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
              </div>
            </Card>
          ))}
          {pending.achievements.map((a) => (
            <Card key={a._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge tone="gold"><Award className="w-3 h-3" /> Achievement</Badge>
                <p className="text-sm font-semibold text-white mt-1">{a.title} — {a.userId?.fullName}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => handleVerifyAch(a._id, 'VERIFIED')}>Verify</Button>
                <Button size="sm" variant="danger" onClick={() => handleVerifyAch(a._id, 'REJECTED')}>Reject</Button>
              </div>
            </Card>
          ))}
          {pending.skills.length === 0 && pending.achievements.length === 0 && (
            <Card className="p-8 text-center text-sm text-slate-400">No pending verification items.</Card>
          )}
        </div>
      )}

      {tab === 'audit' && isFullAdmin && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="uppercase text-slate-400 bg-[#0b1220] border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td className="px-4 py-2.5 text-slate-400">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-2.5 font-mono text-sky-300">{l.action}</td>
                    <td className="px-4 py-2.5 text-slate-300">{l.resourceType}</td>
                    <td className="px-4 py-2.5 text-slate-300">{l.actorId?.fullName || l.actorRole || 'System'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Create Academic Department">
        <form onSubmit={handleCreateDept} className="space-y-3">
          <div><Label>Department Name</Label><Input required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} /></div>
          <div><Label>Code</Label><Input required value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="MECH" /></div>
          <div><Label>Building</Label><Input value={deptForm.building} onChange={(e) => setDeptForm({ ...deptForm, building: e.target.value })} /></div>
          <Button type="submit" className="w-full"><ShieldCheck className="w-4 h-4" /> Create Department</Button>
        </form>
      </Modal>
    </div>
  );
};
