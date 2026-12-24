import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Info, ShieldCheck } from 'lucide-react';
import { CampusLogo, CreatorSignature } from '../../components/common/Brand';
import { Badge, Button, Card, Input, Label } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface DemoAccountHint {
  label: string;
  email: string;
  password: string;
  role: string;
}

export const LoginPage = () => {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountHint[]>([]);
  const [demoWarning, setDemoWarning] = useState('');

  useEffect(() => {
    api
      .get<{ enabled: boolean; warning?: string; accounts: DemoAccountHint[] }>('/public/demo-config')
      .then((res) => {
        if (res.data.enabled && Array.isArray(res.data.accounts)) {
          setDemoAccounts(res.data.accounts);
          setDemoWarning(res.data.warning || 'Evaluation-only demonstration accounts.');
        }
      })
      .catch(() => {
        // Silently ignore — demo helper simply stays hidden
      });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      notify(`Welcome back, ${user.fullName}`, 'success');
      navigate('/app');
    } catch (err) {
      setError((err as Error).message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] campus-grid-bg flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="space-y-5 text-center lg:text-left">
          <CampusLogo />
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            One Campus. One Intelligence. One Connected Future.
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Access your role-tailored Command Centre, Academic Intelligence Hub, Smart Timetable,
            Skill Passport, Project Studio, and institutional knowledge repository.
          </p>
          <div className="pt-2">
            <Badge tone="gold" className="mb-2">
              <ShieldCheck className="w-3 h-3" /> Original Engineering Platform
            </Badge>
            <CreatorSignature />
          </div>
        </div>

        <Card className="p-6 sm:p-8 bg-[#0d1424]/95 border-slate-800 shadow-2xl">
          <h2 className="text-xl font-semibold text-white">Sign in to CAMPUS360</h2>
          <p className="text-xs text-slate-400 mt-1">
            Use your institutional credentials to enter the connected campus.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <Label htmlFor="login-email">Institutional Email</Label>
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campus360.edu"
              />
            </div>
            <div>
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
            {error && (
              <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Authenticating...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {demoAccounts.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
              <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" /> Evaluation Demo Accounts (Click to Fill)
              </p>
              <p className="text-[11px] text-slate-400">{demoWarning}</p>
              <div className="flex flex-wrap gap-1.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-500/60 hover:text-white cursor-pointer"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-5 text-xs text-slate-400 text-center">
            New student?{' '}
            <Link to="/register" className="text-sky-400 hover:text-sky-300 font-medium">
              Create your campus account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
};
