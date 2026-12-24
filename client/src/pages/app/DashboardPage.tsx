import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Compass,
  FolderKanban,
  LifeBuoy,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface DashboardData {
  role: string;
  stats: Record<string, number>;
  upcomingAssignments?: { _id: string; title: string; dueDate: string; courseId?: { code?: string; title?: string } }[];
  upcomingEvents?: { _id: string; title: string; category: string; venue: string; startDate: string; registeredCount: number; capacity: number }[];
  announcements?: { _id: string; title: string; content: string; category: string; isPinned: boolean; createdAt: string }[];
  pendingSubmissions?: { _id: string; studentId?: { fullName?: string; institutionalId?: string }; assignmentId?: { title?: string } }[];
  recommendedResources?: { _id: string; title: string; type: string; url: string; courseId?: { code?: string } }[];
  achievements?: { _id: string; title: string; category: string; verificationStatus: string }[];
  insights?: { severity: string; category: string; title: string; explanation: string }[];
  departments?: { _id: string; name: string; code: string; building: string }[];
}

export const DashboardPage = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get<DashboardData>('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-80" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error || !data) {
    return <EmptyState title="Dashboard Unavailable" description={error || 'Please try again.'} />;
  }

  const s = data.stats;
  const isStudent = user?.role === 'STUDENT';
  const isFaculty = user?.role === 'FACULTY';

  return (
    <div className="space-y-6">
      <PageHeader
        badge={`${user?.role.replace('_', ' ')} Command Centre`}
        title={`Welcome back, ${user?.fullName?.split(' ')[0]}`}
        subtitle="Live operational overview sourced directly from your institution's MongoDB records."
        actions={
          <>
            <Link to={isStudent ? '/app/radar' : '/app/pulse'}>
              <Button variant="outline" size="sm">
                <Compass className="w-4 h-4" />
                {isStudent ? 'Success Radar' : 'Campus Pulse'}
              </Button>
            </Link>
            <Link to="/app/events">
              <Button size="sm">
                <CalendarDays className="w-4 h-4" />
                Explore Events
              </Button>
            </Link>
          </>
        }
      />

      {/* Role-Specific Metric Grid */}
      {isStudent && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Enrolled Courses" value={s.enrolledCourses ?? 0} icon={<BookOpen className="w-4 h-4" />} tone="blue" />
          <StatCard label="Pending Assignments" value={s.pendingAssignments ?? 0} hint={`${s.completedAssignments ?? 0} completed`} icon={<ClipboardList className="w-4 h-4" />} tone="amber" />
          <StatCard label="Skills Tracked" value={s.skillsTracked ?? 0} hint={`${s.verifiedSkills ?? 0} verified`} icon={<Award className="w-4 h-4" />} tone="gold" />
          <StatCard label="Campus Credits" value={s.walletCredits ?? 0} hint="Non-financial ledger" icon={<Wallet className="w-4 h-4" />} tone="emerald" />
        </div>
      )}

      {isFaculty && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Assigned Courses" value={s.assignedCourses ?? 0} icon={<BookOpen className="w-4 h-4" />} tone="blue" />
          <StatCard label="Active Students" value={s.activeStudents ?? 0} icon={<Users className="w-4 h-4" />} tone="cyan" />
          <StatCard label="Pending Evaluations" value={s.pendingEvaluations ?? 0} icon={<ClipboardList className="w-4 h-4" />} tone="amber" />
          <StatCard label="Skill Verifications" value={s.pendingSkillVerifications ?? 0} icon={<Award className="w-4 h-4" />} tone="gold" />
        </div>
      )}

      {!isStudent && !isFaculty && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Total Students" value={s.totalStudents ?? 0} icon={<Users className="w-4 h-4" />} tone="blue" />
          <StatCard label="Faculty Members" value={s.totalFaculty ?? 0} icon={<CheckCircle2 className="w-4 h-4" />} tone="cyan" />
          <StatCard label="Departments / Courses" value={`${s.totalDepartments ?? 0} / ${s.totalCourses ?? 0}`} icon={<Building2 className="w-4 h-4" />} tone="violet" />
          <StatCard label="Pending Helpdesk" value={s.pendingTickets ?? 0} hint={`${s.resolvedTickets ?? 0} resolved`} icon={<LifeBuoy className="w-4 h-4" />} tone="amber" />
        </div>
      )}

      {/* Main Content Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Student Upcoming Assignments */}
          {isStudent && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">Upcoming Assignments</h2>
                <Link to="/app/academics" className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1">
                  Open Hub <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {data.upcomingAssignments && data.upcomingAssignments.length > 0 ? (
                <div className="space-y-2.5">
                  {data.upcomingAssignments.map((a) => (
                    <div key={a._id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                      <div>
                        <p className="text-sm font-medium text-white">{a.title}</p>
                        <p className="text-xs text-slate-400">{a.courseId?.code} · {a.courseId?.title}</p>
                      </div>
                      <Badge tone="amber">Due {formatDate(a.dueDate)}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="All Caught Up" description="No pending assignment submissions right now." />
              )}
            </Card>
          )}

          {/* Faculty Pending Evaluations */}
          {isFaculty && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">Pending Student Evaluations</h2>
                <Link to="/app/academics" className="text-xs text-sky-400 flex items-center gap-1">
                  Grade Now <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {data.pendingSubmissions && data.pendingSubmissions.length > 0 ? (
                <div className="space-y-2.5">
                  {data.pendingSubmissions.map((sub) => (
                    <div key={sub._id} className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                      <div>
                        <p className="text-sm font-medium text-white">{sub.assignmentId?.title}</p>
                        <p className="text-xs text-slate-400">{sub.studentId?.fullName} ({sub.studentId?.institutionalId})</p>
                      </div>
                      <Badge tone="amber">Needs Review</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Queue Clear" description="All submitted assignments have been evaluated." />
              )}
            </Card>
          )}

          {/* Admin Deterministic Intelligence Insights */}
          {!isStudent && !isFaculty && data.insights && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#e6cca0]" />
                  Campus Intelligence Insights
                </h2>
                <Link to="/app/pulse" className="text-xs text-sky-400 flex items-center gap-1">
                  Full Analytics <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.insights.map((ins) => (
                  <div key={ins.title} className="p-3.5 rounded-xl border border-slate-800 bg-[#0b1220]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">{ins.title}</span>
                      <Badge tone={ins.severity === 'WARNING' ? 'amber' : ins.severity === 'POSITIVE' ? 'emerald' : 'cyan'}>
                        {ins.category}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{ins.explanation}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Upcoming Campus Events */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Upcoming Campus Events</h2>
              <Link to="/app/events" className="text-xs text-sky-400 flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(data.upcomingEvents || []).map((ev) => (
                <div key={ev._id} className="p-3.5 rounded-xl border border-slate-800 bg-[#0b1220]">
                  <Badge tone="blue" className="mb-2">{ev.category}</Badge>
                  <p className="text-sm font-semibold text-white line-clamp-1">{ev.title}</p>
                  <p className="text-xs text-slate-400 mt-1">{ev.venue} · {formatDate(ev.startDate)}</p>
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.round((ev.registeredCount / Math.max(1, ev.capacity)) * 100))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {ev.registeredCount}/{ev.capacity} seats reserved
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Rail: Announcements & Quick Links */}
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-white mb-4">Campus Announcements</h2>
            <div className="space-y-3">
              {(data.announcements || []).map((ann) => (
                <div key={ann._id} className="p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge tone={ann.isPinned ? 'gold' : 'slate'}>{ann.category}</Badge>
                    <span className="text-[11px] text-slate-500">{formatDate(ann.createdAt)}</span>
                  </div>
                  <p className="text-sm font-medium text-white">{ann.title}</p>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{ann.content}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-white mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/app/projects" className="p-3 rounded-xl border border-slate-800 bg-[#0b1220] hover:border-blue-500/40 text-xs text-slate-200 flex flex-col gap-1.5">
                <FolderKanban className="w-4 h-4 text-violet-400" />
                Project Studio
              </Link>
              <Link to="/app/helpdesk" className="p-3 rounded-xl border border-slate-800 bg-[#0b1220] hover:border-blue-500/40 text-xs text-slate-200 flex flex-col gap-1.5">
                <LifeBuoy className="w-4 h-4 text-amber-400" />
                Helpdesk Ticket
              </Link>
              <Link to="/app/services" className="p-3 rounded-xl border border-slate-800 bg-[#0b1220] hover:border-blue-500/40 text-xs text-slate-200 flex flex-col gap-1.5">
                <Activity className="w-4 h-4 text-emerald-400" />
                Queue Token
              </Link>
              <Link to="/app/knowledge" className="p-3 rounded-xl border border-slate-800 bg-[#0b1220] hover:border-blue-500/40 text-xs text-slate-200 flex flex-col gap-1.5">
                <BookOpen className="w-4 h-4 text-sky-400" />
                Knowledge Hub
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
