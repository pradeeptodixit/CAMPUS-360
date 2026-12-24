import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge, Card, PageHeader, Skeleton, StatCard } from '../../components/ui';
import { api } from '../../services/api';

const PALETTE = ['#3b82f6', '#38bdf8', '#8b5cf6', '#22c55e', '#f59e0b', '#d4b06a'];

interface PulseData {
  privacyNote: string;
  overview: { totalEvents: number; totalRegistrations: number; totalProjects: number; activeEnrollments: number };
  departmentActivity: { department: string; name: string; members: number | null; suppressed: boolean; courses: number }[];
  ticketByStatus: { status: string; count: number }[];
  ticketByCategory: { category: string; count: number }[];
  eventsByCategory: { category: string; events: number; registrations: number }[];
  discussionsByCategory: { category: string; count: number }[];
  insights: { severity: string; category: string; title: string; explanation: string }[];
}

export const PulsePage = () => {
  const [data, setData] = useState<PulseData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<PulseData>('/intelligence/pulse')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 11 · Campus Pulse & Department Intelligence"
        title="Institutional Engagement Analytics"
        subtitle="Live MongoDB aggregation pipelines with enforced minimum cohort thresholds to protect individual privacy."
      />

      <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex items-start gap-2.5 text-xs text-emerald-200">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
        <span>{data.privacyNote}</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Enrollments" value={data.overview.activeEnrollments} icon={<Activity className="w-4 h-4" />} tone="blue" />
        <StatCard label="Total Events" value={data.overview.totalEvents} icon={<Activity className="w-4 h-4" />} tone="cyan" />
        <StatCard label="Event Registrations" value={data.overview.totalRegistrations} icon={<Activity className="w-4 h-4" />} tone="emerald" />
        <StatCard label="Active Projects" value={data.overview.totalProjects} icon={<Activity className="w-4 h-4" />} tone="violet" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-white mb-4">Events &amp; Registrations by Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.eventsByCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="registrations" name="Registrations" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="events" name="Events" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-white mb-4">Helpdesk Distribution by Category</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.ticketByCategory} dataKey="count" nameKey="category" cx="50%" cy="50%" outerRadius={85} label>
                  {data.ticketByCategory.map((_, idx) => (
                    <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-white mb-4">Department Intelligence Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 pr-4">Active Courses</th>
                <th className="py-2.5 pr-4">Members</th>
                <th className="py-2.5">Privacy Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.departmentActivity.map((d) => (
                <tr key={d.department}>
                  <td className="py-3 pr-4 font-medium text-white">{d.department} — {d.name}</td>
                  <td className="py-3 pr-4 text-slate-300">{d.courses}</td>
                  <td className="py-3 pr-4 text-slate-300">
                    {d.suppressed ? '< threshold' : d.members ?? 0}
                  </td>
                  <td className="py-3">
                    <Badge tone={d.suppressed ? 'amber' : 'emerald'}>
                      {d.suppressed ? 'Masked (small cohort)' : 'Aggregated'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#e6cca0]" /> Deterministic Campus Intelligence Feed
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {data.insights.map((ins) => (
            <div key={ins.title} className="p-3.5 rounded-xl border border-slate-800 bg-[#0b1220]">
              <Badge tone={ins.severity === 'WARNING' ? 'amber' : ins.severity === 'POSITIVE' ? 'emerald' : 'cyan'}>
                {ins.category}
              </Badge>
              <p className="text-sm font-semibold text-white mt-2">{ins.title}</p>
              <p className="text-xs text-slate-400 mt-1">{ins.explanation}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
