import {
  Assignment,
  Course,
  Enrollment,
  Event,
  EventRegistration,
  Project,
  Resource,
  Room,
  Schedule,
  ServiceQueue,
  Skill,
  Submission,
  Ticket,
  User,
} from '../models/index.js';

export interface ScheduleConflict {
  type: 'ROOM_CONFLICT' | 'FACULTY_CONFLICT' | 'SECTION_CONFLICT';
  existingId: string;
  existingTitle: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  reason: string;
}

export interface SuggestedSlot {
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  label: string;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const formatMinutes = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const checkScheduleConflicts = async (params: {
  institutionId: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  roomId: string;
  facultyId: string;
  departmentId: string;
  semester: number;
  section: string;
  excludeId?: string;
}): Promise<{ conflicts: ScheduleConflict[]; suggestions: SuggestedSlot[] }> => {
  const baseFilter: Record<string, unknown> = {
    institutionId: params.institutionId,
    dayOfWeek: params.dayOfWeek,
    startMinutes: { $lt: params.endMinutes },
    endMinutes: { $gt: params.startMinutes },
  };
  if (params.excludeId) {
    baseFilter._id = { $ne: params.excludeId };
  }

  const overlapping = await Schedule.find(baseFilter).populate('roomId', 'name code').populate('facultyId', 'fullName');
  const conflicts: ScheduleConflict[] = [];

  for (const s of overlapping) {
    const roomObj = s.roomId as unknown as { _id: { toString(): string }; code?: string };
    const facObj = s.facultyId as unknown as { _id: { toString(): string }; fullName?: string };

    if (roomObj._id.toString() === params.roomId) {
      conflicts.push({
        type: 'ROOM_CONFLICT',
        existingId: s._id.toString(),
        existingTitle: s.title,
        dayOfWeek: s.dayOfWeek,
        startMinutes: s.startMinutes,
        endMinutes: s.endMinutes,
        reason: `Room ${roomObj.code || ''} is already booked by "${s.title}" (${formatMinutes(s.startMinutes)}–${formatMinutes(s.endMinutes)}).`,
      });
    }
    if (facObj._id.toString() === params.facultyId) {
      conflicts.push({
        type: 'FACULTY_CONFLICT',
        existingId: s._id.toString(),
        existingTitle: s.title,
        dayOfWeek: s.dayOfWeek,
        startMinutes: s.startMinutes,
        endMinutes: s.endMinutes,
        reason: `${facObj.fullName || 'Faculty member'} is already teaching "${s.title}" (${formatMinutes(s.startMinutes)}–${formatMinutes(s.endMinutes)}).`,
      });
    }
    if (
      s.departmentId.toString() === params.departmentId &&
      s.semester === params.semester &&
      s.section === params.section
    ) {
      conflicts.push({
        type: 'SECTION_CONFLICT',
        existingId: s._id.toString(),
        existingTitle: s.title,
        dayOfWeek: s.dayOfWeek,
        startMinutes: s.startMinutes,
        endMinutes: s.endMinutes,
        reason: `Semester ${params.semester} Section ${params.section} already has "${s.title}" (${formatMinutes(s.startMinutes)}–${formatMinutes(s.endMinutes)}).`,
      });
    }
  }

  const suggestions: SuggestedSlot[] = [];
  if (conflicts.length > 0) {
    const duration = Math.max(30, params.endMinutes - params.startMinutes);
    const allBusy = await Schedule.find({
      institutionId: params.institutionId,
      $or: [
        { roomId: params.roomId },
        { facultyId: params.facultyId },
        { departmentId: params.departmentId, semester: params.semester, section: params.section },
      ],
    });

    const candidateDays = [params.dayOfWeek, ...[1, 2, 3, 4, 5].filter((d) => d !== params.dayOfWeek)];
    for (const day of candidateDays) {
      for (let start = 540; start + duration <= 1080; start += 60) {
        const end = start + duration;
        const collides = allBusy.some(
          (b) => b.dayOfWeek === day && b.startMinutes < end && b.endMinutes > start
        );
        if (!collides) {
          suggestions.push({
            dayOfWeek: day,
            startMinutes: start,
            endMinutes: end,
            label: `${DAY_NAMES[day]} ${formatMinutes(start)}–${formatMinutes(end)}`,
          });
          if (suggestions.length >= 4) break;
        }
      }
      if (suggestions.length >= 4) break;
    }
  }

  return { conflicts, suggestions };
};

export const computeStudentSuccessRadar = async (userId: string, institutionId: string) => {
  const user = await User.findOne({ _id: userId, institutionId });
  if (!user) return null;

  const [enrollments, registrations, skills, projects] = await Promise.all([
    Enrollment.find({ institutionId, studentId: userId, status: 'ACTIVE' }).populate('courseId', 'title code tags'),
    EventRegistration.find({ institutionId, userId, status: { $in: ['REGISTERED', 'ATTENDED'] } }),
    Skill.find({ institutionId, userId }),
    Project.find({ institutionId, $or: [{ ownerId: userId }, { 'members.userId': userId }] }),
  ]);

  const courseIds = enrollments.map((e) => e.courseId);
  const assignments = await Assignment.find({ institutionId, courseId: { $in: courseIds }, status: 'PUBLISHED' });
  const submissions = await Submission.find({
    institutionId,
    studentId: userId,
    assignmentId: { $in: assignments.map((a) => a._id) },
  });

  const submittedIds = new Set(submissions.map((s) => s.assignmentId.toString()));
  const totalAssignments = assignments.length;
  const completedAssignments = submittedIds.size;
  const assignmentCompletionRate =
    totalAssignments > 0 ? Math.round((completedAssignments / totalAssignments) * 100) : 100;

  const pendingAssignments = assignments.filter((a) => !submittedIds.has(a._id.toString()));
  const gradedSubs = submissions.filter((s) => typeof s.score === 'number');
  const avgScore =
    gradedSubs.length > 0
      ? Math.round(gradedSubs.reduce((acc, s) => acc + (s.score || 0), 0) / gradedSubs.length)
      : null;

  const attendedEvents = registrations.filter((r) => r.status === 'ATTENDED').length;
  const verifiedSkills = skills.filter((s) => s.verificationStatus === 'VERIFIED').length;
  const avgAttendance =
    enrollments.length > 0
      ? Math.round(enrollments.reduce((acc, e) => acc + e.attendanceRate, 0) / enrollments.length)
      : 100;

  const indicators: {
    id: string;
    label: string;
    status: 'POSITIVE' | 'ATTENTION' | 'OPPORTUNITY';
    summary: string;
    explanation: string;
    metric: string;
  }[] = [];

  indicators.push({
    id: 'assignment-completion',
    label: 'Assignment Completion',
    status: assignmentCompletionRate >= 80 ? 'POSITIVE' : 'ATTENTION',
    summary:
      assignmentCompletionRate >= 80
        ? 'Consistent academic engagement across enrolled courses.'
        : 'Pending academic responsibilities need attention.',
    explanation: `You have submitted ${completedAssignments} out of ${totalAssignments} published assignments across ${enrollments.length} enrolled course(s).`,
    metric: `${assignmentCompletionRate}%`,
  });

  indicators.push({
    id: 'attendance-engagement',
    label: 'Course Participation',
    status: avgAttendance >= 75 ? 'POSITIVE' : 'ATTENTION',
    summary:
      avgAttendance >= 75
        ? 'Steady course participation recorded this term.'
        : 'Lower attendance recorded in selected courses.',
    explanation: `Mean recorded attendance across active enrollments is ${avgAttendance}%. If a record looks inaccurate, you may request verification with your faculty.`,
    metric: `${avgAttendance}%`,
  });

  indicators.push({
    id: 'event-participation',
    label: 'Campus Event Engagement',
    status: registrations.length >= 2 ? 'POSITIVE' : 'OPPORTUNITY',
    summary:
      registrations.length >= 2
        ? 'Active participation in workshops and campus events.'
        : 'Explore upcoming events matching your interests.',
    explanation: `${registrations.length} total event registration(s) (${attendedEvents} marked attended).`,
    metric: `${registrations.length} events`,
  });

  indicators.push({
    id: 'skill-development',
    label: 'Skill Passport Progress',
    status: verifiedSkills >= 1 ? 'POSITIVE' : 'OPPORTUNITY',
    summary:
      skills.length >= 3
        ? 'Building a well-rounded technical and domain portfolio.'
        : 'Consider documenting your key skills with supporting evidence.',
    explanation: `${skills.length} skill(s) listed (${verifiedSkills} verified by faculty/admin).`,
    metric: `${skills.length} skills`,
  });

  indicators.push({
    id: 'project-collaboration',
    label: 'Collaborative Projects',
    status: projects.length >= 1 ? 'POSITIVE' : 'OPPORTUNITY',
    summary:
      projects.length >= 1
        ? 'Actively collaborating on campus project work.'
        : 'Joining a project studio team strengthens practical learning.',
    explanation: `Associated with ${projects.length} project(s) in the Collaborative Project Studio.`,
    metric: `${projects.length} projects`,
  });

  const recommendedResources = await Resource.find({
    institutionId,
    $or: [
      { courseId: { $in: courseIds } },
      { tags: { $in: user.interests } },
    ],
  })
    .populate('courseId', 'code title')
    .limit(5);

  return {
    disclaimer:
      'Supportive development overview derived strictly from permitted academic and activity records. Not an automated grade, label, or consequential assessment.',
    summary: {
      enrolledCourses: enrollments.length,
      assignmentCompletionRate,
      completedAssignments,
      totalAssignments,
      pendingCount: pendingAssignments.length,
      avgScore,
      avgAttendance,
      eventsRegistered: registrations.length,
      eventsAttended: attendedEvents,
      skillsCount: skills.length,
      verifiedSkills,
      projectsCount: projects.length,
    },
    indicators,
    upcomingPendingAssignments: pendingAssignments.slice(0, 5).map((a) => ({
      _id: a._id,
      title: a.title,
      dueDate: a.dueDate,
      courseId: a.courseId,
    })),
    recommendedResources: recommendedResources.map((r) => ({
      _id: r._id,
      title: r.title,
      type: r.type,
      url: r.url,
      course: r.courseId,
      reason: courseIds.some((c) => c.toString() === r.courseId.toString())
        ? 'Directly linked to your enrolled course'
        : 'Matches your selected interests',
    })),
  };
};

export const computeRecommendedOpportunities = async (userId: string, institutionId: string) => {
  const user = await User.findOne({ _id: userId, institutionId });
  if (!user) return { events: [], projects: [], resources: [] };

  const userSkills = await Skill.find({ institutionId, userId }).select('name');
  const interestTokens = new Set(
    [...user.interests, ...userSkills.map((s) => s.name)].map((t) => t.toLowerCase().trim())
  );

  const registeredEventIds = new Set(
    (await EventRegistration.find({ institutionId, userId }).select('eventId')).map((r) =>
      r.eventId.toString()
    )
  );

  const upcomingEvents = await Event.find({
    institutionId,
    status: 'APPROVED',
    endDate: { $gte: new Date() },
  }).sort({ startDate: 1 });

  const scoredEvents = upcomingEvents
    .filter((ev) => !registeredEventIds.has(ev._id.toString()))
    .map((ev) => {
      const reasons: string[] = [];
      let score = 10;
      const matchedTags = ev.tags.filter((t) => interestTokens.has(t.toLowerCase()));
      if (matchedTags.length > 0) {
        score += matchedTags.length * 25;
        reasons.push(`Matches your interests/skills: ${matchedTags.join(', ')}`);
      }
      if (interestTokens.has(ev.category.toLowerCase())) {
        score += 20;
        reasons.push(`Category "${ev.category}" aligns with your profile`);
      }
      if (ev.departmentId && user.departmentId && ev.departmentId.toString() === user.departmentId.toString()) {
        score += 15;
        reasons.push('Hosted by your department');
      }
      if (ev.issueCertificate) {
        score += 10;
        reasons.push('Issues a verifiable participation certificate');
      }
      if (reasons.length === 0) reasons.push('Open campus-wide opportunity');
      return { event: ev, score, reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const recruitingProjects = await Project.find({
    institutionId,
    visibility: 'PUBLIC',
    status: { $in: ['RECRUITING', 'IDEA'] },
    ownerId: { $ne: userId },
    'members.userId': { $ne: userId },
  }).populate('ownerId', 'fullName institutionalId');

  const scoredProjects = recruitingProjects
    .map((p) => {
      const matchedSkills = p.requiredSkills.filter((s) => interestTokens.has(s.toLowerCase()));
      const reasons =
        matchedSkills.length > 0
          ? [`Looking for skills you have: ${matchedSkills.join(', ')}`]
          : ['Open interdisciplinary project seeking collaborators'];
      return {
        project: p,
        score: 10 + matchedSkills.length * 30,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    events: scoredEvents,
    projects: scoredProjects,
    transparencyNote:
      'Recommendations use transparent deterministic matching against your department, selected interests, and Skill Passport entries.',
  };
};

export const estimateQueueWaitMinutes = async (institutionId: string, serviceName: string): Promise<number> => {
  const waitingCount = await ServiceQueue.countDocuments({
    institutionId,
    serviceName,
    status: { $in: ['WAITING', 'CALLED'] },
  });

  const recentCompleted = await ServiceQueue.find({
    institutionId,
    serviceName,
    status: 'COMPLETED',
    calledAt: { $exists: true },
    completedAt: { $exists: true },
  })
    .sort({ completedAt: -1 })
    .limit(20);

  let avgMinutes = 8;
  if (recentCompleted.length > 0) {
    const totalMs = recentCompleted.reduce((acc, q) => {
      const diff = (q.completedAt!.getTime() - q.calledAt!.getTime()) / 60000;
      return acc + Math.max(2, Math.min(45, diff));
    }, 0);
    avgMinutes = Math.round(totalMs / recentCompleted.length);
  }

  return Math.max(avgMinutes, waitingCount * avgMinutes);
};

export const computeCampusInsights = async (institutionId: string) => {
  const now = new Date();
  const soon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [overdueTickets, upcomingDeadlines, roomCount, scheduleCount, activeCourses] = await Promise.all([
    Ticket.countDocuments({
      institutionId,
      status: { $in: ['OPEN', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'] },
      slaDueAt: { $lt: now },
    }),
    Assignment.countDocuments({
      institutionId,
      status: 'PUBLISHED',
      dueDate: { $gte: now, $lte: soon },
    }),
    Room.countDocuments({ institutionId }),
    Schedule.countDocuments({ institutionId }),
    Course.countDocuments({ institutionId, isActive: true }),
  ]);

  const insights: {
    severity: 'INFO' | 'WARNING' | 'POSITIVE';
    category: string;
    title: string;
    explanation: string;
  }[] = [];

  if (overdueTickets > 0) {
    insights.push({
      severity: 'WARNING',
      category: 'Helpdesk SLA',
      title: `${overdueTickets} helpdesk ticket(s) past SLA deadline`,
      explanation: 'Deterministic SLA scan identified active service requests requiring triage or escalation.',
    });
  } else {
    insights.push({
      severity: 'POSITIVE',
      category: 'Helpdesk SLA',
      title: 'All active helpdesk tickets are within SLA',
      explanation: 'No overdue service requests detected across campus departments.',
    });
  }

  insights.push({
    severity: 'INFO',
    category: 'Academic Deadlines',
    title: `${upcomingDeadlines} assignment deadline(s) in the next 7 days`,
    explanation: 'Aggregated from published assignments across active courses.',
  });

  insights.push({
    severity: 'INFO',
    category: 'Scheduling Utilization',
    title: `${scheduleCount} timetable session(s) across ${roomCount} mapped room(s)`,
    explanation: `Supports ${activeCourses} active course(s) with real-time room and faculty conflict checks.`,
  });

  return insights;
};
