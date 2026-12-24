import { Request, Response } from 'express';
import {
  Achievement,
  Announcement,
  Assignment,
  Course,
  Department,
  Enrollment,
  Event,
  EventRegistration,
  Notification,
  Project,
  Resource,
  Skill,
  Submission,
  Ticket,
  User,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { computeCampusInsights } from '../services/intelligenceService.js';

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
  const { userId, institutionId, role, departmentId } = req.user!;
  const now = new Date();

  const [announcements, notifications, upcomingEvents, unreadCount] = await Promise.all([
    Announcement.find({ institutionId, targetRoles: role })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(5)
      .populate('authorId', 'fullName role'),
    Notification.find({ institutionId, userId }).sort({ createdAt: -1 }).limit(6),
    Event.find({ institutionId, status: 'APPROVED', endDate: { $gte: now } })
      .sort({ startDate: 1 })
      .limit(4),
    Notification.countDocuments({ institutionId, userId, isRead: false }),
  ]);

  if (role === 'STUDENT') {
    const [enrollments, registrations, skills, achievements, myTickets, myProjects, userDoc] =
      await Promise.all([
        Enrollment.find({ institutionId, studentId: userId, status: 'ACTIVE' }).populate('courseId', 'code title credits'),
        EventRegistration.find({ institutionId, userId }),
        Skill.find({ institutionId, userId }),
        Achievement.find({ institutionId, userId }).sort({ achievedAt: -1 }).limit(4),
        Ticket.find({ institutionId, reporterId: userId }).sort({ createdAt: -1 }).limit(4),
        Project.find({ institutionId, $or: [{ ownerId: userId }, { 'members.userId': userId }] }).limit(4),
        User.findById(userId).select('walletBalance fullName institutionalId interests'),
      ]);

    const courseIds = enrollments.map((e) => (e.courseId as unknown as { _id: string })._id);
    const [assignments, submissions, recommendedResources] = await Promise.all([
      Assignment.find({ institutionId, courseId: { $in: courseIds }, status: 'PUBLISHED' })
        .sort({ dueDate: 1 })
        .populate('courseId', 'code title'),
      Submission.find({ institutionId, studentId: userId }),
      Resource.find({ institutionId, courseId: { $in: courseIds } }).limit(4).populate('courseId', 'code title'),
    ]);

    const submittedSet = new Set(submissions.map((s) => s.assignmentId.toString()));
    const upcomingAssignments = assignments.filter((a) => !submittedSet.has(a._id.toString())).slice(0, 5);

    return sendSuccess(res, {
      role,
      stats: {
        enrolledCourses: enrollments.length,
        pendingAssignments: upcomingAssignments.length,
        completedAssignments: submittedSet.size,
        eventsRegistered: registrations.length,
        skillsTracked: skills.length,
        verifiedSkills: skills.filter((s) => s.verificationStatus === 'VERIFIED').length,
        activeProjects: myProjects.length,
        walletCredits: userDoc?.walletBalance ?? 0,
        openTickets: myTickets.filter((t) => !['RESOLVED', 'CLOSED'].includes(t.status)).length,
        unreadNotifications: unreadCount,
      },
      upcomingAssignments,
      upcomingEvents,
      achievements,
      recommendedResources,
      announcements,
      notifications,
      myProjects,
    });
  }

  if (role === 'FACULTY') {
    const courses = await Course.find({ institutionId, facultyId: userId, isActive: true });
    const courseIds = courses.map((c) => c._id);
    const [assignments, pendingSubmissions, totalStudents, pendingVerifications, deptAnnouncements] =
      await Promise.all([
        Assignment.find({ institutionId, courseId: { $in: courseIds } }).sort({ dueDate: 1 }).limit(6),
        Submission.find({ institutionId, courseId: { $in: courseIds }, status: 'SUBMITTED' })
          .populate('studentId', 'fullName institutionalId')
          .populate('assignmentId', 'title dueDate')
          .limit(8),
        Enrollment.countDocuments({ institutionId, courseId: { $in: courseIds }, status: 'ACTIVE' }),
        Skill.countDocuments({ institutionId, verificationStatus: 'EVIDENCE_SUBMITTED' }),
        Announcement.find({ institutionId, $or: [{ departmentId }, { departmentId: { $exists: false } }] })
          .sort({ isPinned: -1, createdAt: -1 })
          .limit(5),
      ]);

    return sendSuccess(res, {
      role,
      stats: {
        assignedCourses: courses.length,
        activeStudents: totalStudents,
        pendingEvaluations: pendingSubmissions.length,
        publishedAssignments: assignments.length,
        pendingSkillVerifications: pendingVerifications,
        unreadNotifications: unreadCount,
      },
      courses,
      pendingSubmissions,
      upcomingAssignments: assignments,
      upcomingEvents,
      announcements: deptAnnouncements,
      notifications,
    });
  }

  // DEPARTMENT_ADMIN / ADMIN / SUPER_ADMIN
  const [
    totalStudents,
    totalFaculty,
    totalDepartments,
    totalCourses,
    activeEvents,
    pendingTickets,
    resolvedTickets,
    insights,
    deptBreakdown,
  ] = await Promise.all([
    User.countDocuments({ institutionId, role: 'STUDENT', isActive: true }),
    User.countDocuments({ institutionId, role: { $in: ['FACULTY', 'DEPARTMENT_ADMIN'] }, isActive: true }),
    Department.countDocuments({ institutionId, isActive: true }),
    Course.countDocuments({ institutionId, isActive: true }),
    Event.countDocuments({ institutionId, status: 'APPROVED' }),
    Ticket.countDocuments({ institutionId, status: { $in: ['OPEN', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'] } }),
    Ticket.countDocuments({ institutionId, status: { $in: ['RESOLVED', 'CLOSED'] } }),
    computeCampusInsights(institutionId),
    Department.find({ institutionId, isActive: true }).select('name code building'),
  ]);

  return sendSuccess(res, {
    role,
    stats: {
      totalStudents,
      totalFaculty,
      totalDepartments,
      totalCourses,
      activeEvents,
      pendingTickets,
      resolvedTickets,
      unreadNotifications: unreadCount,
    },
    insights,
    departments: deptBreakdown,
    upcomingEvents,
    announcements,
    notifications,
  });
});
