import { useState, type FormEvent } from 'react';
import { Award, CheckCircle2, Search, XCircle } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Badge, Button, Card, Input, Label } from '../../components/ui';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface VerifiedCert {
  verificationCode: string;
  recipientName: string;
  institutionName: string;
  title: string;
  category: string;
  issuedAt: string;
}

export const VerifyCertificatePage = () => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedCert | null>(null);
  const [error, setError] = useState('');

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api.get<{ verified: boolean; certificate: VerifiedCert }>(
        `/certificates/verify/${encodeURIComponent(code.trim().toUpperCase())}`
      );
      setResult(res.data.certificate);
    } catch (err) {
      setError((err as Error).message || 'Certificate not found');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-8">
          <Badge tone="gold" className="mb-3">
            <Award className="w-3 h-3" /> Achievement Verification Network
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-bold text-white">Verify Digital Certificate</h1>
          <p className="mt-2 text-sm text-slate-400">
            Enter a unique CAMPUS360 verification identifier to independently confirm authenticity.
            Only publicly designated certificate fields are disclosed.
          </p>
        </div>

        <Card className="p-6">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <Label htmlFor="cert-code">Verification Code</Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="cert-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. C360-2026-AITS-8841"
                  required
                />
                <Button type="submit" disabled={loading} className="shrink-0">
                  <Search className="w-4 h-4" />
                  {loading ? 'Checking...' : 'Verify'}
                </Button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Evaluation sample code: <code className="text-sky-400">C360-2026-AITS-8841</code>
              </p>
            </div>
          </form>

          {error && (
            <div className="mt-6 flex items-start gap-3 p-4 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-200">
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Verification Failed</p>
                <p className="text-xs text-rose-300/90 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {result && (
            <div className="mt-6 p-5 rounded-xl border border-emerald-500/35 bg-emerald-500/5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-semibold">Verified Authentic Credential</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2 border-t border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Recipient</p>
                  <p className="font-medium text-white">{result.recipientName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Issuing Institution</p>
                  <p className="font-medium text-white">{result.institutionName}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] text-slate-500 uppercase">Credential Title</p>
                  <p className="font-medium text-white">{result.title}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Category</p>
                  <p className="text-slate-200">{result.category}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">Issued On</p>
                  <p className="text-slate-200">{formatDate(result.issuedAt)}</p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </PublicLayout>
  );
};
