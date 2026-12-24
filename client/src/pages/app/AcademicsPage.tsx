import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, FileText, Plus, Search, Upload } from 'lucide-react';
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
  Skeleton,
  Tabs,
  Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

interface CourseItem {
  _id: string;
  code: string;
  title: string;
  description: string;
  semester: number;
  section: string;
  credits: number;
  enrolledCount: number;
  syllabusSummary?: string;
  departmentId?: { _id: string; name: string; code: string };
  facultyId?: { fullName: string; email: string };
  myEnrollment?: { status: string; attendanceRate: number; currentGrade?: string } | null;
}

interface AssignmentItem {
  _id: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  courseId?: { _id: string; code: string; title: string };
  mySubmission?: { status: string; score?: number; feedback?: string; isLate?: boolean; content?: string } | null;
  submissionStats?: { total: number; pending: number };
}

interface ResourceItem {
  _id: string;
  title: string;
  description: string;
  type: string;
  url: string;
  courseId?: { code: string; title: string };
}

export const AcademicsPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const isStaff = user && ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const [tab, setTab] = useState('courses');
  const [search, setSearch] = useState('');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [departments, setDepartments] = useState<{ _id: string; name: string; code: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [courseModal, setCourseModal] = useState(false);
  const [asnModal, setAsnModal] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [gradeTarget, setGradeTarget] = useState<AssignmentItem | null>(null);
  const [submissions, setSubmissions] = useState<{ _id: string; studentId?: { fullName: string; institutionalId: string }; content: string; status: string; score?: number; feedback?: string }[]>([]);

  // Form states
  const [courseForm, setCourseForm] = useState({ code: '', title: '', description: '', departmentId: '', semester: '6', credits: '4', section: 'A' });
  const [asnForm, setAsnForm] = useState({ courseId: '', title: '', description: '', dueDate: '', maxScore: '100' });
  const [submitContent, setSubmitContent] = useState('');
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: string; feedback: string }>>({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cRes, aRes, rRes, dRes] = await Promise.all([
        api.get<CourseItem[]>(`/courses${search ? `?q=${encodeURIComponent(search)}` : ''}`),
        api.get<AssignmentItem[]>('/assignments'),
        api.get<ResourceItem[]>('/resources'),
        api.get<typeof departments>('/departments'),
      ]);
      setCourses(cRes.data);
      setAssignments(aRes.data);
      setResources(rRes.data);
      setDepartments(dRes.data);
      if (dRes.data[0] && !courseForm.departmentId) {
        setCourseForm((p) => ({ ...p, departmentId: dRes.data[0]._id }));
      }
      if (cRes.data[0] && !asnForm.courseId) {
        setAsnForm((p) => ({ ...p, courseId: cRes.data[0]._id }));
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleEnroll = async (courseId: string) => {
    try {
      const res = await api.post<{ enrolled: boolean }>(`/courses/${courseId}/enroll`);
      notify(res.data.enrolled ? 'Enrolled in course' : 'Dropped course', 'success');
      loadAll();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/courses', {
        ...courseForm,
        semester: Number(courseForm.semester),
        credits: Number(courseForm.credits),
      });
      notify('Course created successfully', 'success');
      setCourseModal(false);
      setCourseForm((p) => ({ ...p, code: '', title: '', description: '' }));
      loadAll();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/assignments', {
        ...asnForm,
        maxScore: Number(asnForm.maxScore),
      });
      notify('Assignment published & students notified', 'success');
      setAsnModal(false);
      setAsnForm((p) => ({ ...p, title: '', description: '', dueDate: '' }));
      loadAll();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSubmitAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!submitTarget) return;
    try {
      await api.post(`/assignments/${submitTarget._id}/submit`, { content: submitContent });
      notify('Assignment submitted successfully', 'success');
      setSubmitTarget(null);
      setSubmitContent('');
      loadAll();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const openGradingModal = async (asn: AssignmentItem) => {
    setGradeTarget(asn);
    try {
      const res = await api.get<typeof submissions>(`/assignments/${asn._id}/submissions`);
      setSubmissions(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleGrade = async (subId: string) => {
    const inp = gradeInputs[subId];
    if (!inp?.score) return;
    try {
      await api.patch(`/submissions/${subId}/grade`, {
        score: Number(inp.score),
        feedback: inp.feedback || '',
      });
      notify('Evaluation saved & student notified', 'success');
      if (gradeTarget) openGradingModal(gradeTarget);
      loadAll();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 02 · Academic Intelligence Hub"
        title="Courses, Assignments & Resources"
        subtitle="Manage enrollments, academic materials, assignment workflows, and faculty evaluations."
        actions={
          isStaff && (
            <>
              <Button variant="outline" size="sm" onClick={() => setAsnModal(true)}>
                <Plus className="w-4 h-4" /> New Assignment
              </Button>
              <Button size="sm" onClick={() => setCourseModal(true)}>
                <Plus className="w-4 h-4" /> New Course
              </Button>
            </>
          )
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'courses', label: 'Course Workspaces', count: courses.length },
          { id: 'assignments', label: 'Assignments', count: assignments.length },
          { id: 'resources', label: 'Learning Resources', count: resources.length },
        ]}
      />

      {tab === 'courses' && (
        <div className="space-y-4">
          <div className="flex gap-2 max-w-md">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search course code or title..."
            />
            <Button variant="secondary" onClick={loadAll}>
              <Search className="w-4 h-4" />
            </Button>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-44" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <EmptyState title="No Courses Found" description="Try another search query or create a course." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => (
                <Card key={c._id} className="p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="blue">{c.code}</Badge>
                        <Badge tone="slate">Sem {c.semester} · Sec {c.section}</Badge>
                      </div>
                      <span className="text-xs text-slate-400">{c.credits} credits</span>
                    </div>
                    <h3 className="text-base font-semibold text-white mt-3">{c.title}</h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{c.description}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      Faculty: <span className="text-slate-300">{c.facultyId?.fullName || 'Assigned'}</span> · {c.enrolledCount} enrolled
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                    {c.myEnrollment ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Enrolled · {c.myEnrollment.attendanceRate}% attendance
                        {c.myEnrollment.currentGrade && <Badge tone="gold">{c.myEnrollment.currentGrade}</Badge>}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">{c.departmentId?.code} Department</span>
                    )}
                    {user?.role === 'STUDENT' && (
                      <Button
                        size="sm"
                        variant={c.myEnrollment ? 'outline' : 'primary'}
                        onClick={() => handleToggleEnroll(c._id)}
                      >
                        {c.myEnrollment ? 'Drop' : 'Enroll'}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-3">
          {assignments.length === 0 ? (
            <EmptyState title="No Assignments" description="Published course assignments will appear here." />
          ) : (
            assignments.map((a) => (
              <Card key={a._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="cyan">{a.courseId?.code || 'Course'}</Badge>
                    <Badge tone="slate">Max {a.maxScore} pts</Badge>
                    <span className="text-xs text-slate-400">Due {formatDate(a.dueDate)}</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{a.title}</h3>
                  <p className="text-xs text-slate-400">{a.description}</p>
                  {a.mySubmission?.feedback && (
                    <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-2.5 py-1.5 inline-block mt-1">
                      Feedback: {a.mySubmission.feedback}
                    </p>
                  )}
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  {user?.role === 'STUDENT' ? (
                    a.mySubmission ? (
                      <Badge tone={a.mySubmission.status === 'GRADED' ? 'emerald' : 'blue'}>
                        {a.mySubmission.status === 'GRADED'
                          ? `Graded: ${a.mySubmission.score}/${a.maxScore}`
                          : 'Submitted'}
                      </Badge>
                    ) : (
                      <Button size="sm" onClick={() => setSubmitTarget(a)}>
                        <Upload className="w-3.5 h-3.5" /> Submit Work
                      </Button>
                    )
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => openGradingModal(a)}>
                      <FileText className="w-3.5 h-3.5" />
                      Submissions ({a.submissionStats?.total ?? 0})
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'resources' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {resources.map((r) => (
            <Card key={r._id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Badge tone="violet">{r.type}</Badge>
                  <span className="text-xs text-slate-400">{r.courseId?.code}</span>
                </div>
                <h3 className="text-sm font-semibold text-white">{r.title}</h3>
                <p className="text-xs text-slate-400">{r.description}</p>
              </div>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 p-2 rounded-lg border border-slate-700 text-sky-400 hover:bg-slate-800"
                aria-label={`Open ${r.title}`}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </Card>
          ))}
        </div>
      )}

      {/* Create Course Modal */}
      <Modal open={courseModal} onClose={() => setCourseModal(false)} title="Create Course">
        <form onSubmit={handleCreateCourse} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Course Code</Label>
              <Input required value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} placeholder="CS402" />
            </div>
            <div>
              <Label>Department</Label>
              <Select value={courseForm.departmentId} onChange={(e) => setCourseForm({ ...courseForm, departmentId: e.target.value })}>
                {departments.map((d) => <option key={d._id} value={d._id}>{d.code} — {d.name}</option>)}
              </Select>
            </div>
          </div>
          <div>
            <Label>Title</Label>
            <Input required value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Semester</Label><Input type="number" min={1} max={12} value={courseForm.semester} onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })} /></div>
            <div><Label>Credits</Label><Input type="number" min={1} max={8} value={courseForm.credits} onChange={(e) => setCourseForm({ ...courseForm, credits: e.target.value })} /></div>
            <div><Label>Section</Label><Input value={courseForm.section} onChange={(e) => setCourseForm({ ...courseForm, section: e.target.value })} /></div>
          </div>
          <Button type="submit" className="w-full"><BookOpen className="w-4 h-4" /> Create Course</Button>
        </form>
      </Modal>

      {/* Create Assignment Modal */}
      <Modal open={asnModal} onClose={() => setAsnModal(false)} title="Publish Assignment">
        <form onSubmit={handleCreateAssignment} className="space-y-3">
          <div>
            <Label htmlFor="asn-course">Course</Label>
            <Select id="asn-course" value={asnForm.courseId} onChange={(e) => setAsnForm({ ...asnForm, courseId: e.target.value })}>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.code} — {c.title}</option>)}
            </Select>
          </div>
          <div><Label htmlFor="asn-title">Title</Label><Input id="asn-title" required value={asnForm.title} onChange={(e) => setAsnForm({ ...asnForm, title: e.target.value })} /></div>
          <div><Label htmlFor="asn-description">Description</Label><Textarea id="asn-description" required rows={3} value={asnForm.description} onChange={(e) => setAsnForm({ ...asnForm, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="asn-due-date">Due Date</Label><Input id="asn-due-date" type="date" required value={asnForm.dueDate} onChange={(e) => setAsnForm({ ...asnForm, dueDate: e.target.value })} /></div>
            <div><Label htmlFor="asn-max-score">Max Score</Label><Input id="asn-max-score" type="number" required value={asnForm.maxScore} onChange={(e) => setAsnForm({ ...asnForm, maxScore: e.target.value })} /></div>
          </div>
          <Button type="submit" className="w-full">Publish &amp; Notify Students</Button>
        </form>
      </Modal>

      {/* Submit Assignment Modal */}
      <Modal open={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={`Submit: ${submitTarget?.title || ''}`}>
        <form onSubmit={handleSubmitAssignment} className="space-y-4">
          <div>
            <Label>Submission Response / Notes</Label>
            <Textarea
              required
              rows={5}
              value={submitContent}
              onChange={(e) => setSubmitContent(e.target.value)}
              placeholder="Summarize your completed work, key methodology, or solution notes..."
            />
          </div>
          <Button type="submit" className="w-full">Confirm Submission</Button>
        </form>
      </Modal>

      {/* Grading Modal */}
      <Modal open={Boolean(gradeTarget)} onClose={() => setGradeTarget(null)} title={`Submissions: ${gradeTarget?.title || ''}`} maxWidth="max-w-2xl">
        <div className="space-y-4">
          {submissions.length === 0 ? (
            <EmptyState title="No Submissions Yet" description="Student submissions will appear here once submitted." />
          ) : (
            submissions.map((sub) => (
              <div key={sub._id} className="p-4 rounded-xl border border-slate-800 bg-[#0b1220] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {sub.studentId?.fullName} ({sub.studentId?.institutionalId})
                  </span>
                  <Badge tone={sub.status === 'GRADED' ? 'emerald' : 'amber'}>
                    {sub.status} {typeof sub.score === 'number' ? `· ${sub.score}` : ''}
                  </Badge>
                </div>
                <p className="text-xs text-slate-300">{sub.content}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <Input
                    type="number"
                    placeholder={`Score (/${gradeTarget?.maxScore})`}
                    value={gradeInputs[sub._id]?.score ?? ''}
                    onChange={(e) =>
                      setGradeInputs((p) => ({ ...p, [sub._id]: { score: e.target.value, feedback: p[sub._id]?.feedback || '' } }))
                    }
                  />
                  <Input
                    placeholder="Feedback note"
                    value={gradeInputs[sub._id]?.feedback ?? ''}
                    onChange={(e) =>
                      setGradeInputs((p) => ({ ...p, [sub._id]: { score: p[sub._id]?.score || '', feedback: e.target.value } }))
                    }
                  />
                  <Button size="sm" onClick={() => handleGrade(sub._id)}>Save Grade</Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};
