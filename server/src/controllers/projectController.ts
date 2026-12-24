import { Request, Response } from 'express';
import { Project, ProjectTask } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { escapeRegex } from '../utils/sanitize.js';
import { emitToRoom } from '../services/socketService.js';

const canViewProject = (project: InstanceType<typeof Project>, userId: string, role: string) => {
  if (project.visibility === 'PUBLIC') return true;
  if (['ADMIN', 'SUPER_ADMIN'].includes(role)) return true;
  if (project.ownerId.toString() === userId) return true;
  return project.members.some((m) => m.userId.toString() === userId);
};

const canModifyProject = (project: InstanceType<typeof Project>, userId: string, role: string) => {
  if (['ADMIN', 'SUPER_ADMIN'].includes(role)) return true;
  if (project.ownerId.toString() === userId) return true;
  return project.members.some((m) => m.userId.toString() === userId);
};

export const listProjects = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const filter: Record<string, unknown> = { institutionId };
  if (!['ADMIN', 'SUPER_ADMIN'].includes(role)) {
    filter.$or = [{ visibility: 'PUBLIC' }, { ownerId: userId }, { 'members.userId': userId }];
  }
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$and = [{ $or: [{ title: rx }, { description: rx }, { requiredSkills: rx }] }];
  }

  const projects = await Project.find(filter)
    .populate('ownerId', 'fullName institutionalId role')
    .populate('members.userId', 'fullName institutionalId role')
    .populate('mentorId', 'fullName designation')
    .sort({ updatedAt: -1 });

  sendSuccess(res, projects, 'Projects retrieved');
});

export const getProjectDetail = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId })
    .populate('ownerId', 'fullName institutionalId email')
    .populate('members.userId', 'fullName institutionalId email role')
    .populate('mentorId', 'fullName email designation')
    .populate('comments.userId', 'fullName role');
  if (!project) throw notFound('Project not found');
  if (!canViewProject(project, userId, role)) {
    throw forbidden('This private project workspace is restricted to team members');
  }
  const tasks = await ProjectTask.find({ projectId: project._id, institutionId }).populate(
    'assigneeId',
    'fullName institutionalId'
  );
  sendSuccess(res, { project, tasks });
});

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, departmentId } = req.user!;
  const project = await Project.create({
    ...req.body,
    institutionId,
    departmentId: req.body.departmentId || departmentId,
    ownerId: userId,
    members: [{ userId, role: 'LEAD', joinedAt: new Date() }],
  });
  sendSuccess(res, project, 'Project workspace created', 201);
});

export const joinProject = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (project.visibility === 'TEAM_ONLY') {
    throw forbidden('Private projects require team invitation');
  }
  if (!project.members.some((m) => m.userId.toString() === userId)) {
    project.members.push({
      userId: userId as unknown as typeof project.members[0]['userId'],
      role: req.body.role || 'CONTRIBUTOR',
      joinedAt: new Date(),
    });
    if (project.status === 'RECRUITING' || project.status === 'IDEA') {
      project.status = 'ACTIVE';
    }
    await project.save();
  }
  sendSuccess(res, project, 'Joined project team');
});

export const addProjectTask = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (!canModifyProject(project, userId, role)) throw forbidden('Only project team members can add tasks');

  const task = await ProjectTask.create({
    ...req.body,
    institutionId,
    projectId: project._id,
    dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
  });

  // Recompute project progress
  const allTasks = await ProjectTask.find({ projectId: project._id });
  const doneCount = allTasks.filter((t) => t.status === 'DONE').length;
  project.progressPercent = allTasks.length > 0 ? Math.round((doneCount / allTasks.length) * 100) : 0;
  await project.save();

  emitToRoom(`project:${project._id}`, 'project:taskUpdated', { projectId: project._id, task });
  sendSuccess(res, task, 'Task created', 201);
});

export const updateProjectTask = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const task = await ProjectTask.findOne({ _id: req.params.taskId, institutionId });
  if (!task) throw notFound('Task not found');

  const project = await Project.findOne({ _id: task.projectId, institutionId });
  if (!project) throw notFound('Parent project not found');
  if (!canModifyProject(project, userId, role)) {
    throw forbidden('Only project team members or admins may update project tasks');
  }

  if (req.body.status) task.status = req.body.status;
  if (req.body.title) task.title = req.body.title;
  if (req.body.priority) task.priority = req.body.priority;
  await task.save();

  const allTasks = await ProjectTask.find({ projectId: task.projectId });
  const doneCount = allTasks.filter((t) => t.status === 'DONE').length;
  const progressPercent = allTasks.length > 0 ? Math.round((doneCount / allTasks.length) * 100) : 0;
  await Project.findByIdAndUpdate(task.projectId, { progressPercent });

  emitToRoom(`project:${task.projectId}`, 'project:taskUpdated', {
    projectId: task.projectId,
    task,
    progressPercent,
  });

  sendSuccess(res, { task, progressPercent }, 'Task updated');
});

export const addMilestone = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (!canModifyProject(project, userId, role)) throw forbidden('Only project team members can add tasks');

  project.milestones.push({
    title: req.body.title,
    dueDate: new Date(req.body.dueDate),
    completed: false,
  });
  await project.save();
  sendSuccess(res, project, 'Milestone added', 201);
});

export const addProjectComment = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (!canModifyProject(project, userId, role)) throw forbidden('Only project team members can add tasks');

  project.comments.push({
    userId: userId as unknown as typeof project.comments[0]['userId'],
    content: req.body.content,
    createdAt: new Date(),
  });
  await project.save();
  emitToRoom(`project:${project._id}`, 'project:commentAdded', { projectId: project._id });
  sendSuccess(res, project, 'Comment posted', 201);
});

export const requestMentor = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (project.ownerId.toString() !== userId) throw forbidden('Only the project lead can request mentoring');
  project.mentorRequested = true;
  await project.save();
  sendSuccess(res, project, 'Faculty mentoring request submitted');
});
