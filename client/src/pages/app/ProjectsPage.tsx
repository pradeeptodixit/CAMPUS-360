import { useEffect, useState, type FormEvent } from 'react';
import { FolderKanban, Plus, UserPlus, Users } from 'lucide-react';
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
  Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface ProjectItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  visibility: string;
  status: string;
  requiredSkills: string[];
  progressPercent: number;
  mentorRequested: boolean;
  ownerId: { _id: string; fullName: string };
  members: { userId: { _id: string; fullName: string }; role: string }[];
  mentorId?: { fullName: string };
}

interface TaskItem {
  _id: string;
  title: string;
  status: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
  priority: string;
}

export const ProjectsPage = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<{ project: ProjectItem; tasks: TaskItem[] } | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Software Engineering',
    visibility: 'PUBLIC',
    requiredSkills: 'TypeScript, React, MongoDB',
  });

  const load = async () => {
    try {
      const res = await api.get<ProjectItem[]>('/projects');
      setProjects(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = async (id: string) => {
    try {
      const res = await api.get<{ project: ProjectItem; tasks: TaskItem[] }>(`/projects/${id}`);
      setSelected(res.data);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/projects', {
        ...form,
        requiredSkills: form.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      notify('Project workspace created', 'success');
      setCreateOpen(false);
      setForm({ title: '', description: '', category: 'Software Engineering', visibility: 'PUBLIC', requiredSkills: '' });
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleJoin = async (id: string) => {
    try {
      await api.post(`/projects/${id}/join`);
      notify('Joined project team!', 'success');
      load();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !newTaskTitle.trim()) return;
    await api.post(`/projects/${selected.project._id}/tasks`, { title: newTaskTitle.trim() });
    setNewTaskTitle('');
    openDetail(selected.project._id);
    load();
  };

  const handleCycleTask = async (task: TaskItem) => {
    const order: TaskItem['status'][] = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    await api.patch(`/projects/tasks/${task._id}`, { status: next });
    if (selected) openDetail(selected.project._id);
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 08 · Collaborative Project Studio"
        title="Teams, Tasks & Project Marketplace"
        subtitle="Interdisciplinary student collaboration with workspace isolation, milestones, progress tracking, and faculty mentoring."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New Project
          </Button>
        }
      />

      {projects.length === 0 ? (
        <EmptyState title="No Projects Yet" description="Create a project idea or workspace to collaborate with peers." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((p) => {
            const isMember =
              p.ownerId._id === user?._id || p.members.some((m) => m.userId._id === user?._id);
            return (
              <Card key={p._id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Badge tone="violet">{p.category}</Badge>
                    <Badge tone={p.status === 'ACTIVE' ? 'emerald' : 'cyan'}>{p.status}</Badge>
                    {p.visibility === 'TEAM_ONLY' && <Badge tone="amber">Private</Badge>}
                  </div>
                  <h3 className="text-lg font-semibold text-white">{p.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {p.requiredSkills.map((sk) => (
                      <span key={sk} className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">{sk}</span>
                    ))}
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {p.members.length} members</span>
                      <span>{p.progressPercent}% complete</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-violet-500 rounded-full" style={{ width: `${p.progressPercent}%` }} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                  {!isMember && p.visibility === 'PUBLIC' && (
                    <Button size="sm" variant="outline" onClick={() => handleJoin(p._id)}>
                      <UserPlus className="w-3.5 h-3.5" /> Join Team
                    </Button>
                  )}
                  <Button size="sm" onClick={() => openDetail(p._id)}>
                    <FolderKanban className="w-3.5 h-3.5" /> Open Workspace
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Project Workspace">
        <form onSubmit={handleCreate} className="space-y-3">
          <div><Label>Project Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><Label>Description</Label><Textarea required minLength={10} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            <div>
              <Label>Visibility</Label>
              <Select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="PUBLIC">Public (Discoverable)</option>
                <option value="TEAM_ONLY">Team Only (Private)</option>
              </Select>
            </div>
          </div>
          <div><Label>Required Skills (comma-separated)</Label><Input value={form.requiredSkills} onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })} /></div>
          <Button type="submit" className="w-full">Launch Workspace</Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.project.title || ''}
        subtitle={selected?.project.mentorId ? `Mentor: ${selected.project.mentorId.fullName}` : 'Task Board & Milestones'}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            <form onSubmit={handleAddTask} className="flex gap-2">
              <Input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a new project task..."
              />
              <Button type="submit" size="sm">Add</Button>
            </form>
            <div className="space-y-2">
              {selected.tasks.map((task) => (
                <div key={task._id} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-800 bg-[#0b1220]">
                  <span className="text-sm text-white">{task.title}</span>
                  <button
                    onClick={() => handleCycleTask(task)}
                    className="cursor-pointer"
                    title="Click to advance task status"
                  >
                    <Badge tone={task.status === 'DONE' ? 'emerald' : task.status === 'IN_PROGRESS' ? 'blue' : 'slate'}>
                      {task.status.replace('_', ' ')}
                    </Badge>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
