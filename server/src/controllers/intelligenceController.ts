import { Request, Response } from 'express';
import {
  Course,
  Department,
  Discussion,
  Enrollment,
  Event,
  EventRegistration,
  Institution,
  Project,
  Ticket,
  User,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  computeCampusInsights,
  computeRecommendedOpportunities,
  computeStudentSuccessRadar,
} from '../services/intelligenceService.js';

export const getSuccessRadar = asyncHandler(async (req: Request, res: Response) => {
  const targetUserId =
    ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(req.user!.role) && req.query.studentId
      ? String(req.query.studentId)
      : req.user!.userId;

  const radar = await computeStudentSuccessRadar(targetUserId, req.user!.institutionId);
  sendSuccess(res, radar, 'Explainable Student Success Radar generated');
});

export const getOpportunities = asyncHandler(async (req: Request, res: Response) => {
  const data = await computeRecommendedOpportunities(req.user!.userId, req.user!.institutionId);
  sendSuccess(res, data, 'Personalized opportunities computed');
});

export const getCampusPulse = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const institution = await Institution.findById(institutionId);
  const minCohort = institution?.policies.minCohortSizeForAnalytics ?? 3;

  const [
    departments,
    ticketByStatus,
    ticketByCategory,
    eventsByCategory,
    discussionsByCategory,
    usersByDept,
    coursesByDept,
    totalEvents,
    totalRegistrations,
    totalProjects,
    insights,
  ] = await Promise.all([
    Department.find({ institutionId, isActive: true }).select('name code'),
    Ticket.aggregate([
      { $match: { institutionId: institution?._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: { institutionId: institution?._id } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Event.aggregate([
      { $match: { institutionId: institution?._id } },
      { $group: { _id: '$category', events: { $sum: 1 }, registrations: { $sum: '$registeredCount' } } },
    ]),
    Discussion.aggregate([
      { $match: { institutionId: institution?._id, moderationStatus: 'ACTIVE' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    User.aggregate([
      { $match: { institutionId: institution?._id, isActive: true } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
    ]),
    Course.aggregate([
      { $match: { institutionId: institution?._id, isActive: true } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
    ]),
    Event.countDocuments({ institutionId }),
    EventRegistration.countDocuments({ institutionId }),
    Project.countDocuments({ institutionId }),
    computeCampusInsights(institutionId),
  ]);

  const userDeptMap = new Map(usersByDept.map((u) => [String(u._id), u.count]));
  const courseDeptMap = new Map(coursesByDept.map((c) => [String(c._id), c.count]));

  // Apply minimum cohort threshold so small groups are never exposed individually
  const departmentActivity = departments.map((d) => {
    const members = userDeptMap.get(d._id.toString()) || 0;
    const courses = courseDeptMap.get(d._id.toString()) || 0;
    return {
      department: d.code,
      name: d.name,
      members: members >= minCohort ? members : null,
      suppressed: members > 0 && members < minCohort,
      courses,
    };
  });

  const enrollmentsTotal = await Enrollment.countDocuments({ institutionId, status: 'ACTIVE' });

  sendSuccess(res, {
    privacyNote: `Aggregated institutional analytics enforce a minimum cohort threshold of ${minCohort} members. No identifiable individual records are exposed.`,
    overview: {
      totalEvents,
      totalRegistrations,
      totalProjects,
      activeEnrollments: enrollmentsTotal,
    },
    departmentActivity,
    ticketByStatus: ticketByStatus.map((t) => ({ status: t._id, count: t.count })),
    ticketByCategory: ticketByCategory.map((t) => ({ category: t._id, count: t.count })),
    eventsByCategory: eventsByCategory.map((e) => ({
      category: e._id,
      events: e.events,
      registrations: e.registrations,
    })),
    discussionsByCategory: discussionsByCategory.map((d) => ({ category: d._id, count: d.count })),
    insights,
  });
});
