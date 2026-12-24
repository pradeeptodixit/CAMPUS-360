import mongoose from 'mongoose';
import { Request, Response } from 'express';
import {
  Announcement,
  Assignment,
  Course,
  Enrollment,
  Resource,
  Submission,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, forbidden, notFound } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/sanitize.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';

export const listCourses = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20);
  const filter: Record<string, unknown> = { institutionId, isActive: true };

  if (req.query.departmentId) filter.departmentId = req.query.departmentId;
  if (req.query.semester) filter.semester = Number(req.query.semester);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ title: rx }, { code: rx }, { description: rx }, { tags: rx }];
  }

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .populate('departmentId', 'name code')
      .populate('facultyId', 'fullName email designation')
      .sort({ code: 1 })
      .skip(skip)
      .limit(limit),
    Course.countDocuments(filter),
  ]);

  const enrollments =
    role === 'STUDENT'
      ? await Enrollment.find({ institutionId, studentId: userId, status: 'ACTIVE' })
      : [];
  const enrolledMap = new Map(enrollments.map((e) => [e.courseId.toString(), e]));

  const instObjectId = new mongoose.Types.ObjectId(institutionId);
  const enrollmentCounts = await Enrollment.aggregate([
    { $match: { institutionId: instObjectId, status: 'ACTIVE' } },
    { $group: { _id: '$courseId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(enrollmentCounts.map((c) => [c._id.toString(), c.count]));

  const enriched = courses.map((c) => ({
    ...c.toJSON(),
    enrolledCount: countMap.get(c._id.toString()) || 0,
    myEnrollment: enrolledMap.get(c._id.toString()) || null,
  }));

  sendSuccess(res, enriched, 'Courses retrieved', 200, buildPaginationMeta(total, page, limit));
});

export const getCourseWorkspace = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const course = await Course.findOne({ _id: req.params.id, institutionId })
    .populate('departmentId', 'name code building')
    .populate('facultyId', 'fullName email designation');
  if (!course) throw notFound('Course not found');

  const [enrollments, assignments, resources, announcements, mySubmissions] = await Promise.all([
    Enrollment.find({ institutionId, courseId: course._id, status: 'ACTIVE' })
      .populate('studentId', 'fullName institutionalId email semester section'),
    Assignment.find({ institutionId, courseId: course._id }).sort({ dueDate: 1 }),
    Resource.find({ institutionId, courseId: course._id }).sort({ createdAt: -1 }),
    Announcement.find({ institutionId, courseId: course._id }).sort({ isPinned: -1, createdAt: -1 }),
    Submission.find({ institutionId, courseId: course._id, studentId: userId }),
  ]);

  sendSuccess(res, {
    course,
    enrolledCount: enrollments.length,
    students: req.user!.role === 'STUDENT' ? [] : enrollments,
    isEnrolled: enrollments.some((e) => (e.studentId as unknown as { _id: { toString(): string } })._id.toString() === userId),
    assignments,
    resources,
    announcements,
    mySubmissions,
  });
});

export const createCourse = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const facultyId = role === 'FACULTY' ? userId : req.body.facultyId || userId;
  const course = await Course.create({
    ...req.body,
    institutionId,
    facultyId,
  });
  await recordAudit({
    institutionId,
    actorId: userId,
    actorRole: role,
    action: 'COURSE_CREATED',
    resourceType: 'Course',
    resourceId: course._id.toString(),
  });
  sendSuccess(res, course, 'Course created successfully', 201);
});

export const toggleEnroll = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const course = await Course.findOne({ _id: req.params.id, institutionId });
  if (!course) throw notFound('Course not found');

  const existing = await Enrollment.findOne({ courseId: course._id, studentId: userId });
  if (existing && existing.status === 'ACTIVE') {
    existing.status = 'DROPPED';
    await existing.save();
    return sendSuccess(res, { enrolled: false }, 'Dropped course successfully');
  }
  if (existing) {
    existing.status = 'ACTIVE';
    await existing.save();
    return sendSuccess(res, { enrolled: true, enrollment: existing }, 'Re-enrolled in course');
  }

  const enrollment = await Enrollment.create({
    institutionId,
    courseId: course._id,
    studentId: userId,
    status: 'ACTIVE',
  });
  sendSuccess(res, { enrolled: true, enrollment }, 'Enrolled in course successfully', 201);
});

export const listAssignments = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const filter: Record<string, unknown> = { institutionId };
  if (req.query.courseId) filter.courseId = req.query.courseId;
  if (req.query.q) {
    filter.title = new RegExp(escapeRegex(String(req.query.q)), 'i');
  }

  const assignments = await Assignment.find(filter)
    .populate('courseId', 'code title facultyId')
    .sort({ dueDate: 1 });

  if (role === 'STUDENT') {
    const subs = await Submission.find({ institutionId, studentId: userId });
    const subMap = new Map(subs.map((s) => [s.assignmentId.toString(), s]));
    const data = assignments.map((a) => ({
      ...a.toJSON(),
      mySubmission: subMap.get(a._id.toString()) || null,
    }));
    return sendSuccess(res, data, 'Assignments retrieved');
  }

  const instObjectId = new mongoose.Types.ObjectId(institutionId);
  const counts = await Submission.aggregate([
    { $match: { institutionId: instObjectId } },
    {
      $group: {
        _id: '$assignmentId',
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'SUBMITTED'] }, 1, 0] } },
      },
    },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c]));
  const data = assignments.map((a) => ({
    ...a.toJSON(),
    submissionStats: countMap.get(a._id.toString()) || { total: 0, pending: 0 },
  }));
  sendSuccess(res, data, 'Assignments retrieved');
});

export const createAssignment = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const course = await Course.findOne({ _id: req.body.courseId, institutionId });
  if (!course) throw notFound('Course not found');

  const assignment = await Assignment.create({
    ...req.body,
    institutionId,
    createdBy: userId,
    dueDate: new Date(req.body.dueDate),
  });

  // Notify enrolled students
  const enrolled = await Enrollment.find({ institutionId, courseId: course._id, status: 'ACTIVE' });
  await Promise.all(
    enrolled.map((e) =>
      createNotification({
        institutionId,
        userId: e.studentId,
        title: `New Assignment: ${course.code}`,
        message: `"${assignment.title}" is due ${assignment.dueDate.toDateString()}.`,
        type: 'ASSIGNMENT',
        link: '/app/academics',
      })
    )
  );

  sendSuccess(res, assignment, 'Assignment published successfully', 201);
});

export const submitAssignment = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const assignment = await Assignment.findOne({ _id: req.params.id, institutionId });
  if (!assignment) throw notFound('Assignment not found');

  const isLate = new Date() > assignment.dueDate;
  const submission = await Submission.findOneAndUpdate(
    { assignmentId: assignment._id, studentId: userId },
    {
      institutionId,
      assignmentId: assignment._id,
      courseId: assignment.courseId,
      studentId: userId,
      content: req.body.content,
      attachmentUrl: req.body.attachmentUrl,
      submittedAt: new Date(),
      isLate,
      status: 'SUBMITTED',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  sendSuccess(res, submission, isLate ? 'Submission recorded (late)' : 'Assignment submitted successfully', 201);
});

export const listSubmissions = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, role } = req.user!;
  if (role === 'STUDENT') throw forbidden('Only faculty or administrators can view all submissions');

  const submissions = await Submission.find({ institutionId, assignmentId: req.params.id })
    .populate('studentId', 'fullName institutionalId email')
    .sort({ submittedAt: -1 });
  sendSuccess(res, submissions, 'Submissions retrieved');
});

export const gradeSubmission = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const submission = await Submission.findOne({ _id: req.params.submissionId, institutionId });
  if (!submission) throw notFound('Submission not found');

  const assignment = await Assignment.findById(submission.assignmentId);
  if (assignment && req.body.score > assignment.maxScore) {
    throw badRequest(`Score cannot exceed maximum score of ${assignment.maxScore}`);
  }

  submission.score = req.body.score;
  submission.feedback = req.body.feedback;
  submission.status = req.body.status || 'GRADED';
  submission.gradedBy = userId as unknown as typeof submission.gradedBy;
  submission.gradedAt = new Date();
  await submission.save();

  await createNotification({
    institutionId,
    userId: submission.studentId,
    title: 'Assignment Evaluated',
    message: `Your submission for "${assignment?.title || 'Assignment'}" received ${submission.score}/${assignment?.maxScore || 100}.`,
    type: 'ASSIGNMENT',
    link: '/app/academics',
  });

  sendSuccess(res, submission, 'Submission graded successfully');
});

export const addResource = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const course = await Course.findOne({ _id: req.body.courseId, institutionId });
  if (!course) throw notFound('Course not found');

  const resource = await Resource.create({
    ...req.body,
    institutionId,
    uploadedBy: userId,
  });
  sendSuccess(res, resource, 'Course resource added', 201);
});

export const listResources = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const filter: Record<string, unknown> = { institutionId };
  if (req.query.courseId) filter.courseId = req.query.courseId;
  const resources = await Resource.find(filter)
    .populate('courseId', 'code title')
    .sort({ createdAt: -1 });
  sendSuccess(res, resources, 'Resources retrieved');
});
