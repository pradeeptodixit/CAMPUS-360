import { Request, Response } from 'express';
import { Assignment, Event, Project, Schedule } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, conflict, notFound } from '../utils/AppError.js';
import { checkScheduleConflicts } from '../services/intelligenceService.js';

export const listSchedules = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const filter: Record<string, unknown> = { institutionId };

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  if (req.query.section) filter.section = String(req.query.section);
  if (req.query.facultyId) filter.facultyId = req.query.facultyId;
  if (req.query.roomId) filter.roomId = req.query.roomId;
  if (req.query.dayOfWeek !== undefined && req.query.dayOfWeek !== '') {
    filter.dayOfWeek = Number(req.query.dayOfWeek);
  }

  const schedules = await Schedule.find(filter)
    .populate('departmentId', 'name code')
    .populate('courseId', 'code title')
    .populate('facultyId', 'fullName institutionalId')
    .populate('roomId', 'name code building floor')
    .sort({ dayOfWeek: 1, startMinutes: 1 });

  sendSuccess(res, schedules, 'Timetable schedules retrieved');
});

export const previewConflicts = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const { dayOfWeek, startMinutes, endMinutes, roomId, facultyId, departmentId, semester, section, excludeId } =
    req.body;
  if (endMinutes <= startMinutes) {
    throw badRequest('End time must be after start time');
  }

  const result = await checkScheduleConflicts({
    institutionId,
    dayOfWeek: Number(dayOfWeek),
    startMinutes: Number(startMinutes),
    endMinutes: Number(endMinutes),
    roomId,
    facultyId,
    departmentId,
    semester: Number(semester || 1),
    section: section || 'A',
    excludeId,
  });

  sendSuccess(res, result, result.conflicts.length > 0 ? 'Scheduling conflicts detected' : 'Slot is conflict-free');
});

export const createSchedule = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  if (req.body.endMinutes <= req.body.startMinutes) {
    throw badRequest('End time must be after start time');
  }

  const { conflicts, suggestions } = await checkScheduleConflicts({
    institutionId,
    dayOfWeek: req.body.dayOfWeek,
    startMinutes: req.body.startMinutes,
    endMinutes: req.body.endMinutes,
    roomId: req.body.roomId,
    facultyId: req.body.facultyId,
    departmentId: req.body.departmentId,
    semester: req.body.semester,
    section: req.body.section,
  });

  if (conflicts.length > 0) {
    throw conflict('Cannot create schedule due to overlapping room, faculty, or section booking', {
      conflicts,
      suggestions,
    });
  }

  const created = await Schedule.create({
    ...req.body,
    institutionId,
  });
  const populated = await Schedule.findById(created._id)
    .populate('departmentId', 'name code')
    .populate('courseId', 'code title')
    .populate('facultyId', 'fullName')
    .populate('roomId', 'name code building');

  sendSuccess(res, populated, 'Schedule slot added with zero conflicts', 201);
});

export const deleteSchedule = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await Schedule.findOneAndDelete({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
  });
  if (!deleted) throw notFound('Schedule entry not found');
  sendSuccess(res, null, 'Schedule slot removed');
});

export const getUnifiedDeadlines = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const now = new Date();
  const horizon = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

  const [assignments, events, projects] = await Promise.all([
    Assignment.find({ institutionId, status: 'PUBLISHED', dueDate: { $gte: now, $lte: horizon } })
      .populate('courseId', 'code title')
      .sort({ dueDate: 1 }),
    Event.find({ institutionId, status: 'APPROVED', registrationDeadline: { $gte: now, $lte: horizon } })
      .sort({ registrationDeadline: 1 }),
    Project.find({
      institutionId,
      $or: [{ ownerId: userId }, { 'members.userId': userId }],
    }),
  ]);

  const deadlines = [
    ...assignments.map((a) => ({
      id: `asn-${a._id}`,
      type: 'ASSIGNMENT' as const,
      title: a.title,
      subtitle: (a.courseId as unknown as { code?: string; title?: string })?.code || 'Course',
      dueDate: a.dueDate,
      link: '/app/academics',
    })),
    ...events.map((e) => ({
      id: `evt-${e._id}`,
      type: 'EVENT_REGISTRATION' as const,
      title: `Register: ${e.title}`,
      subtitle: e.category,
      dueDate: e.registrationDeadline,
      link: '/app/events',
    })),
    ...projects.flatMap((p) =>
      p.milestones
        .filter((m) => !m.completed && m.dueDate >= now && m.dueDate <= horizon)
        .map((m) => ({
          id: `prj-${p._id}-${m._id}`,
          type: 'PROJECT_MILESTONE' as const,
          title: m.title,
          subtitle: p.title,
          dueDate: m.dueDate,
          link: '/app/projects',
        }))
    ),
  ].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  sendSuccess(res, deadlines, 'Unified academic deadlines retrieved');
});
