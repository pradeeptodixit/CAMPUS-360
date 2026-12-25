import { Request, Response } from 'express';
import { Department, Project, ProjectTask } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, forbidden, notFound } from '../utils/AppError.js';
import { escapeRegex } from '../utils/sanitize.js';
import { emitToRoom } from '../services/socketService.js';

const isGlobalAdmin = (role: string) => ['ADMIN', 'SUPER_ADMIN'].includes(role);

const isMember = (project: InstanceType<typeof Project>, userId: string) =>
  project.ownerId.toString() === userId ||
  project.members.some((m) => m.userId.toString() === userId);

const isLeadOrAdmin = (project: InstanceType<typeof Project>, userId: string, role: string) =>
  isGlobalAdmin(role) ||
  project.ownerId.toString() === userId ||
  project.members.some((m) => m.userId.toString() === userId && m.role === 'LEAD');

const canViewProject = (project: InstanceType<typeof Project>, userId: string, role: string) =>
  project.visibility === 'PUBLIC' || isGlobalAdmin(role) || isMember(project, userId);

const recomputeProgress = async (projectId: unknown) => {
  const allTasks = await ProjectTask.find({ projectId });
  const doneCount = allTasks.filter((t) => t.status === 'DONE').length;
  const progressPercent = allTasks.length > 0 ? Math.round((doneCount / allTasks.length) * 100) : 0;
  await Project.findByIdAndUpdate(projectId, { progressPercent });
  return progressPercent;
};

export const listProjects = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const filter: Record<string, unknown> = { institutionId };
  if (!isGlobalAdmin(role)) {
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
  let resolvedDept = departmentId;
  if (req.body.departmentId) {
    const dept = await Department.findOne({ _id: req.body.departmentId, institutionId });
    if (!dept) {
      throw badRequest('Selected department does not belong to your institution');
    }
    resolvedDept = dept._id.toString();
  }

  const project = await Project.create({
    ...req.body,
    institutionId,
    departmentId: resolvedDept,
    ownerId: userId,
    members: [{ userId, role: 'LEAD', joinedAt: new Date() }],
  });
  sendSuccess(res, project, 'Project workspace created', 201);
});

export const deleteProject = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (project.ownerId.toString() !== userId && !isGlobalAdmin(role)) {
    throw forbidden('Only the project owner or an administrator may delete this project');
  }
  await ProjectTask.deleteMany({ projectId: project._id, institutionId });
  await project.deleteOne();
  sendSuccess(res, null, 'Project deleted');
});

export const joinProject = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (project.visibility === 'TEAM_ONLY') {
    throw forbidden('Private projects require team invitation');
  }
  if (project.status === 'COMPLETED') {
    throw badRequest('Cannot join a completed project');
  }
  if (!project.members.some((m) => m.userId.toString() === userId)) {
    project.members.push({
      userId: userId as unknown as typeof project.members[0]['userId'],
      role: 'CONTRIBUTOR', // Joining users always enter as CONTRIBUTOR; never self-assign LEAD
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
  if (!isMember(project, userId) && !isGlobalAdmin(role)) {
    throw forbidden('Only project team members or admins may create tasks');
  }

  if (req.body.assigneeId) {
    const assigneeIsMember = isMember(project, String(req.body.assigneeId));
    if (!assigneeIsMember) {
      throw badRequest('Task assignee must be a member of this project in your institution');
    }
  }

  const task = await ProjectTask.create({
    ...req.body,
    institutionId,
    projectId: project._id,
    dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
  });

  const progressPercent = await recomputeProgress(project._id);
  emitToRoom(`project:${project._id}`, 'project:taskUpdated', { projectId: project._id, task, progressPercent });
  sendSuccess(res, task, 'Task created', 201);
});

export const updateProjectTask = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const task = await ProjectTask.findOne({ _id: req.params.taskId, institutionId });
  if (!task) throw notFound('Task not found');

  const project = await Project.findOne({ _id: task.projectId, institutionId });
  if (!project) throw notFound('Parent project not found');

  const leadOrAdmin = isLeadOrAdmin(project, userId, role);
  const member = isMember(project, userId);
  if (!leadOrAdmin && !member) {
    throw forbidden('Only project team members or admins may update project tasks');
  }

  const isAssignee = Boolean(task.assigneeId && task.assigneeId.toString() === userId);
  const isUnassigned = !task.assigneeId;

  // Ordinary members may only update tasks assigned to them (or unassigned tasks), and only status
  if (!leadOrAdmin) {
    if (!isAssignee && !isUnassigned) {
      throw forbidden('Only the project lead, admin, or task assignee may modify this task');
    }
    if (req.body.title !== undefined || req.body.priority !== undefined || req.body.assigneeId !== undefined) {
      throw forbidden('Only project leads or admins may edit task title, priority, or assignee');
    }
  }

  if (req.body.assigneeId !== undefined && leadOrAdmin) {
    if (req.body.assigneeId && !isMember(project, String(req.body.assigneeId))) {
      throw badRequest('Assignee must be a member of this project');
    }
    task.assigneeId = req.body.assigneeId || undefined;
  }
  if (req.body.status) task.status = req.body.status;
  if (req.body.title && leadOrAdmin) task.title = req.body.title;
  if (req.body.priority && leadOrAdmin) task.priority = req.body.priority;
  await task.save();

  const progressPercent = await recomputeProgress(task.projectId);
  emitToRoom(`project:${task.projectId}`, 'project:taskUpdated', {
    projectId: task.projectId,
    task,
    progressPercent,
  });

  sendSuccess(res, { task, progressPercent }, 'Task updated');
});

export const deleteProjectTask = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const task = await ProjectTask.findOne({ _id: req.params.taskId, institutionId });
  if (!task) throw notFound('Task not found');

  const project = await Project.findOne({ _id: task.projectId, institutionId });
  if (!project) throw notFound('Parent project not found');
  if (!isLeadOrAdmin(project, userId, role)) {
    throw forbidden('Only project leads or admins may delete project tasks');
  }

  await task.deleteOne();
  const progressPercent = await recomputeProgress(project._id);
  emitToRoom(`project:${project._id}`, 'project:taskUpdated', {
    projectId: project._id,
    deletedTaskId: task._id,
    progressPercent,
  });
  sendSuccess(res, { progressPercent }, 'Task deleted');
});

export const addMilestone = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (!isLeadOrAdmin(project, userId, role)) {
    throw forbidden('Only the project lead or an administrator may manage milestones');
  }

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
  if (!isMember(project, userId) && !isGlobalAdmin(role)) {
    throw forbidden('Only project team members or admins may post project comments');
  }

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
  const { institutionId, userId, role } = req.user!;
  const project = await Project.findOne({ _id: req.params.id, institutionId });
  if (!project) throw notFound('Project not found');
  if (!isLeadOrAdmin(project, userId, role)) {
    throw forbidden('Only the project owner or lead can request mentoring');
  }
  project.mentorRequested = true;
  await project.save();
  sendSuccess(res, project, 'Faculty mentoring request submitted');
});
