import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { Badge, Card, Skeleton } from '../../components/ui';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface PublicProfileData {
  profile: {
    fullName: string;
    institutionalId: string;
    role: string;
    headline: string;
    bio: string;
    department?: { name: string; code: string };
    institution?: { name: string; code: string };
    email?: string;
  };
  skills: { _id: string; name: string; category: string; proficiency: string; verificationStatus: string }[];
  achievements: { _id: string; title: string; description: string; category: string; achievedAt: string; verificationStatus: string }[];
  certificates: { _id: string; verificationCode: string; title: string; issuedAt: string }[];
}

export const PublicProfilePage = () => {
  const { institutionalId } = useParams();
  const [data, setData] = useState<PublicProfileData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<PublicProfileData>(`/passport/public/${encodeURIComponent(institutionalId || '')}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Profile unavailable'))
      .finally(() => setLoading(false));
  }, [institutionalId]);

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
        {loading && <Skeleton className="h-64 w-full" />}
        {error && (
          <Card className="p-8 text-center">
            <h1 className="text-xl font-semibold text-white">Profile Unavailable</h1>
            <p className="text-sm text-slate-400 mt-2">{error}</p>
          </Card>
        )}
        {data && (
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <Badge tone="cyan" className="mb-2">
                    <ShieldCheck className="w-3 h-3" /> Verified Campus Identity
                  </Badge>
                  <h1 className="text-3xl font-bold text-white">{data.profile.fullName}</h1>
                  <p className="text-sm text-slate-300 mt-1">{data.profile.headline || data.profile.role}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    {data.profile.institution?.name} · {data.profile.department?.name || 'General'} ·{' '}
                    {data.profile.institutionalId}
                  </p>
                </div>
              </div>
              {data.profile.bio && <p className="mt-4 text-sm text-slate-300">{data.profile.bio}</p>}
            </Card>

            {data.skills.length > 0 && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold text-white mb-4">Skill Passport</h2>
                <div className="flex flex-wrap gap-2">
                  {data.skills.map((s) => (
                    <div key={s._id} className="px-3 py-2 rounded-lg border border-slate-800 bg-[#0b1220] flex items-center gap-2">
                      <span className="text-sm text-white font-medium">{s.name}</span>
                      <Badge tone={s.verificationStatus === 'VERIFIED' ? 'emerald' : 'slate'}>
                        {s.verificationStatus === 'VERIFIED' && <CheckCircle2 className="w-3 h-3" />}
                        {s.verificationStatus.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {data.achievements.length > 0 && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold text-white mb-4">Achievements</h2>
                <div className="space-y-3">
                  {data.achievements.map((a) => (
                    <div key={a._id} className="p-4 rounded-xl border border-slate-800 bg-[#0b1220]">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">{a.title}</h3>
                        <Badge tone={a.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}>
                          {a.verificationStatus.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{a.description}</p>
                      <p className="text-[11px] text-slate-500 mt-2">{formatDate(a.achievedAt)}</p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {data.certificates.length > 0 && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#e6cca0]" /> Public Certificates
                </h2>
                <div className="space-y-2">
                  {data.certificates.map((c) => (
                    <div key={c._id} className="flex items-center justify-between p-3 rounded-lg border border-slate-800 bg-[#0b1220] text-sm">
                      <span className="text-slate-100">{c.title}</span>
                      <span className="text-xs font-mono text-sky-400">{c.verificationCode}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
