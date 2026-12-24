import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, ExternalLink, Plus, Printer, ShieldCheck, Trash2 } from 'lucide-react';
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

interface PassportData {
  skills: { _id: string; name: string; category: string; proficiency: string; evidenceNote?: string; verificationStatus: string }[];
  achievements: { _id: string; title: string; description: string; category: string; achievedAt: string; verificationStatus: string; certificateCode?: string }[];
  certificates: { _id: string; verificationCode: string; title: string; category: string; issuedAt: string }[];
}

export const PassportPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<PassportData | null>(null);
  const [skillModal, setSkillModal] = useState(false);
  const [achModal, setAchModal] = useState(false);

  const [skillForm, setSkillForm] = useState({ name: '', category: 'TECHNICAL', proficiency: 'INTERMEDIATE', evidenceUrl: '', evidenceNote: '' });
  const [achForm, setAchForm] = useState({ title: '', description: '', category: 'PROJECT', evidenceUrl: '' });

  const load = async () => {
    try {
      const res = await api.get<PassportData>('/passport');
      setData(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/passport/skills', skillForm);
      notify('Skill added to passport', 'success');
      setSkillModal(false);
      setSkillForm({ name: '', category: 'TECHNICAL', proficiency: 'INTERMEDIATE', evidenceUrl: '', evidenceNote: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteSkill = async (id: string) => {
    await api.del(`/passport/skills/${id}`);
    notify('Skill removed', 'info');
    load();
  };

  const handleAddAch = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/passport/achievements', { ...achForm, isPublic: true });
      notify('Achievement added', 'success');
      setAchModal(false);
      setAchForm({ title: '', description: '', category: 'PROJECT', evidenceUrl: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const statusTone = (st: string) =>
    st === 'VERIFIED' ? 'emerald' : st === 'EVIDENCE_SUBMITTED' ? 'amber' : st === 'REJECTED' ? 'rose' : 'slate';

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 07 · Digital Skill Passport & Campus Identity"
        title="Skill Passport & Verified Credentials"
        subtitle="Explicit verification tiers ensure unverified skills are never misrepresented as verified credentials."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="no-print">
              <Printer className="w-4 h-4" /> Print Report
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAchModal(true)} className="no-print">
              <Plus className="w-4 h-4" /> Add Achievement
            </Button>
            <Button size="sm" onClick={() => setSkillModal(true)} className="no-print">
              <Plus className="w-4 h-4" /> Add Skill
            </Button>
          </>
        }
      />

      {/* Digital Campus Identity Card */}
      <Card className="p-6 bg-gradient-to-br from-[#0e172a] via-[#101c34] to-[#0a1222] border-[#d4b06a]/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Badge tone="gold">
              <ShieldCheck className="w-3 h-3" /> Campus Digital Identity
            </Badge>
            <h2 className="text-2xl font-bold text-white mt-2">{user?.fullName}</h2>
            <p className="text-sm text-slate-300">{user?.headline || user?.role}</p>
            <p className="text-xs text-slate-400">
              ID: <code className="text-sky-400 font-mono">{user?.institutionalId}</code> · {user?.email} · Role: {user?.role}
            </p>
          </div>
          <Link to={`/profile/${user?.institutionalId}`} className="no-print">
            <Button variant="gold" size="sm">
              <ExternalLink className="w-3.5 h-3.5" /> View Public Profile
            </Button>
          </Link>
        </div>
      </Card>

      {/* Skills */}
      <Card className="p-5">
        <h3 className="text-base font-semibold text-white mb-4">Tracked Skills ({data?.skills.length ?? 0})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(data?.skills || []).map((s) => (
            <div key={s._id} className="p-3.5 rounded-xl border border-slate-800 bg-[#0b1220] flex flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-white">{s.name}</p>
                  <p className="text-[11px] text-slate-400">{s.category} · {s.proficiency}</p>
                </div>
                <button
                  onClick={() => handleDeleteSkill(s._id)}
                  aria-label={`Remove ${s.name}`}
                  className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer no-print"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {s.evidenceNote && <p className="text-xs text-slate-400">{s.evidenceNote}</p>}
              <Badge tone={statusTone(s.verificationStatus)} className="w-fit">
                {s.verificationStatus === 'VERIFIED' && <CheckCircle2 className="w-3 h-3" />}
                {s.verificationStatus.replace('_', ' ')}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Achievements & Certificates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="text-base font-semibold text-white mb-4">Achievements Timeline</h3>
          <div className="space-y-3">
            {(data?.achievements || []).map((a) => (
              <div key={a._id} className="p-4 rounded-xl border border-slate-800 bg-[#0b1220]">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">{a.title}</h4>
                  <Badge tone={statusTone(a.verificationStatus)}>{a.verificationStatus.replace('_', ' ')}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">{a.description}</p>
                <p className="text-[11px] text-slate-500 mt-2">{a.category} · {formatDate(a.achievedAt)}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
            <Award className="w-4 h-4 text-[#e6cca0]" /> Verified Event Certificates
          </h3>
          <div className="space-y-3">
            {(data?.certificates || []).map((c) => (
              <div key={c._id} className="p-4 rounded-xl border border-[#d4b06a]/25 bg-[#0b1220]">
                <p className="text-sm font-semibold text-white">{c.title}</p>
                <p className="text-xs text-slate-400 mt-1">{c.category} · Issued {formatDate(c.issuedAt)}</p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <code className="font-mono text-sky-400">{c.verificationCode}</code>
                  <Link to="/verify" className="text-[#e6cca0] hover:underline no-print">Verify Publicly</Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Add Skill Modal */}
      <Modal open={skillModal} onClose={() => setSkillModal(false)} title="Add Skill to Passport">
        <form onSubmit={handleAddSkill} className="space-y-3">
          <div><Label>Skill Name</Label><Input required value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} placeholder="e.g. Docker, GraphQL, Leadership" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={skillForm.category} onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}>
                {['TECHNICAL', 'SOFT', 'DOMAIN', 'RESEARCH', 'TOOLING'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label>Proficiency</Label>
              <Select value={skillForm.proficiency} onChange={(e) => setSkillForm({ ...skillForm, proficiency: e.target.value })}>
                {['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'].map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
          </div>
          <div><Label>Evidence URL (optional — upgrades status to EVIDENCE_SUBMITTED)</Label><Input value={skillForm.evidenceUrl} onChange={(e) => setSkillForm({ ...skillForm, evidenceUrl: e.target.value })} /></div>
          <div><Label>Evidence Note (optional)</Label><Textarea rows={2} value={skillForm.evidenceNote} onChange={(e) => setSkillForm({ ...skillForm, evidenceNote: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save Skill</Button>
        </form>
      </Modal>

      {/* Add Achievement Modal */}
      <Modal open={achModal} onClose={() => setAchModal(false)} title="Record Achievement">
        <form onSubmit={handleAddAch} className="space-y-3">
          <div><Label>Title</Label><Input required value={achForm.title} onChange={(e) => setAchForm({ ...achForm, title: e.target.value })} /></div>
          <div><Label>Category</Label>
            <Select value={achForm.category} onChange={(e) => setAchForm({ ...achForm, category: e.target.value })}>
              {['PROJECT', 'COMPETITION', 'HACKATHON', 'WORKSHOP', 'CERTIFICATION', 'RESEARCH', 'LEADERSHIP'].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <div><Label>Description</Label><Textarea rows={3} value={achForm.description} onChange={(e) => setAchForm({ ...achForm, description: e.target.value })} /></div>
          <div><Label>Evidence URL (optional)</Label><Input value={achForm.evidenceUrl} onChange={(e) => setAchForm({ ...achForm, evidenceUrl: e.target.value })} /></div>
          <Button type="submit" className="w-full">Save Achievement</Button>
        </form>
      </Modal>
    </div>
  );
};
