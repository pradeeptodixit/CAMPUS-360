import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CampusLogo, CreatorSignature } from '../../components/common/Brand';
import { Button, Card, Input, Label, Select } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

export const RegisterPage = () => {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [departments, setDepartments] = useState<{ _id: string; name: string; code: string }[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    institutionalId: '',
    departmentId: '',
    semester: '1',
    interests: 'Programming, Web Development, Technical',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get<{ departments: typeof departments }>('/public/institutions')
      .then((res) => {
        setDepartments(res.data.departments);
        if (res.data.departments[0]) {
          setForm((prev) => ({ ...prev, departmentId: res.data.departments[0]._id }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        institutionalId: form.institutionalId || undefined,
        departmentId: form.departmentId || undefined,
        semester: Number(form.semester),
        interests: form.interests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      notify('Student account created. Welcome to CAMPUS360!', 'success');
      navigate('/app');
    } catch (err) {
      setError((err as Error).message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] campus-grid-bg flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <CampusLogo />
          <CreatorSignature subtle />
        </div>

        <Card className="p-6 sm:p-8 bg-[#0d1424]/95">
          <h1 className="text-xl font-semibold text-white">Create Student Identity</h1>
          <p className="text-xs text-slate-400 mt-1">
            Public registration provisions a standard STUDENT account. Administrative roles require
            authorized institutional provisioning.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <Label htmlFor="reg-name">Full Name</Label>
              <Input
                id="reg-name"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Your full name"
              />
            </div>
            <div>
              <Label htmlFor="reg-email">Email</Label>
              <Input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@campus360.edu"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="reg-pass">Password (min 8 chars)</Label>
                <Input
                  id="reg-pass"
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="reg-id">Institutional ID (optional)</Label>
                <Input
                  id="reg-id"
                  value={form.institutionalId}
                  onChange={(e) => setForm({ ...form, institutionalId: e.target.value })}
                  placeholder="Auto-assigned if empty"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="reg-dept">Department</Label>
                <Select
                  id="reg-dept"
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                >
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="reg-sem">Semester</Label>
                <Select
                  id="reg-sem"
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="reg-interests">Interests (comma-separated)</Label>
              <Input
                id="reg-interests"
                value={form.interests}
                onChange={(e) => setForm({ ...form, interests: e.target.value })}
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Register & Enter Campus'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-5 text-xs text-slate-400 text-center">
            Already registered?{' '}
            <Link to="/login" className="text-sky-400 hover:text-sky-300 font-medium">
              Sign in here
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
};
