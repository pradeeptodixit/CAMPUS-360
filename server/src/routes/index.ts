import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  createAchievementSchema,
  createAnnouncementSchema,
  createAssignmentSchema,
  createCourseSchema,
  createDepartmentSchema,
  createDiscussionSchema,
  createEmergencyAlertSchema,
  createEventSchema,
  createFeedbackIdeaSchema,
  createKnowledgeDocSchema,
  createProjectSchema,
  createProjectTaskSchema,
  updateProjectTaskSchema,
  createMilestoneSchema,
  createProjectCommentSchema,
  createQueueTokenSchema,
  createResourceSchema,
  createScheduleSchema,
  createSkillSchema,
  createTicketSchema,
  eventFeedbackSchema,
  gradeSubmissionSchema,
  loginSchema,
  registerSchema,
  submitAssignmentSchema,
  updateProfileSchema,
  updateTicketStatusSchema,
  verifyPassportSchema,
} from '../validators/index.js';
import * as authCtrl from '../controllers/authController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import * as academicCtrl from '../controllers/academicController.js';
import * as scheduleCtrl from '../controllers/scheduleController.js';
import * as eventCtrl from '../controllers/eventController.js';
import * as intelCtrl from '../controllers/intelligenceController.js';
import * as passportCtrl from '../controllers/passportController.js';
import * as projectCtrl from '../controllers/projectController.js';
import * as communityCtrl from '../controllers/communityController.js';
import * as helpdeskCtrl from '../controllers/helpdeskController.js';
import * as opsCtrl from '../controllers/campusOpsController.js';
import * as adminCtrl from '../controllers/adminController.js';

const router = Router();

// --- Public Health & Metadata ---
router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'CAMPUS360 API',
    creator: 'Pradeepto Dixit',
    version: '1.0.0',
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

router.get('/public/institutions', authCtrl.getPublicInstitutions);
router.get('/public/demo-config', authCtrl.getPublicDemoConfig);
router.get('/certificates/verify/:code', eventCtrl.verifyCertificatePublic);
router.get('/passport/public/:institutionalId', passportCtrl.getPublicProfile);

// --- Authentication ---
router.post('/auth/register', authLimiter, validateBody(registerSchema), authCtrl.register);
router.post('/auth/login', authLimiter, validateBody(loginSchema), authCtrl.login);
router.post('/auth/refresh', authLimiter, authCtrl.refreshSession);
router.post('/auth/logout', authCtrl.logout);

// All routes below require valid JWT authentication
router.use(authenticate);

router.get('/auth/me', authCtrl.getMe);
router.patch('/auth/me', validateBody(updateProfileSchema), authCtrl.updateMe);
router.post('/auth/deactivation-request', authCtrl.requestDeactivation);
router.get('/privacy/export', opsCtrl.exportMyData);

// --- Dashboard Command Centre ---
router.get('/dashboard', getDashboard);

// --- Academic Intelligence Hub ---
router.get('/courses', academicCtrl.listCourses);
router.post(
  '/courses',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createCourseSchema),
  academicCtrl.createCourse
);
router.get('/courses/:id', academicCtrl.getCourseWorkspace);
router.post('/courses/:id/enroll', academicCtrl.toggleEnroll);

router.get('/assignments', academicCtrl.listAssignments);
router.post(
  '/assignments',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createAssignmentSchema),
  academicCtrl.createAssignment
);
router.post('/assignments/:id/submit', validateBody(submitAssignmentSchema), academicCtrl.submitAssignment);
router.get(
  '/assignments/:id/submissions',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  academicCtrl.listSubmissions
);
router.patch(
  '/submissions/:submissionId/grade',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(gradeSubmissionSchema),
  academicCtrl.gradeSubmission
);

router.get('/resources', academicCtrl.listResources);
router.post(
  '/resources',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createResourceSchema),
  academicCtrl.addResource
);

// --- Smart Timetable & Scheduling ---
router.get('/schedules', scheduleCtrl.listSchedules);
router.post('/schedules/check-conflicts', scheduleCtrl.previewConflicts);
router.post(
  '/schedules',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createScheduleSchema),
  scheduleCtrl.createSchedule
);
router.delete(
  '/schedules/:id',
  authorize('DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  scheduleCtrl.deleteSchedule
);
router.get('/deadlines', scheduleCtrl.getUnifiedDeadlines);

// --- Events, Registrations & Certificates ---
router.get('/events', eventCtrl.listEvents);
router.post('/events', validateBody(createEventSchema), eventCtrl.createEvent);
router.patch(
  '/events/:id/approval',
  authorize('DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  eventCtrl.approveEvent
);
router.post('/events/:id/register', eventCtrl.registerForEvent);
router.get('/events/:id/qr', eventCtrl.getEventQr);
router.post('/events/:id/check-in', eventCtrl.checkInAndIssueCertificate);
router.post('/events/:id/feedback', validateBody(eventFeedbackSchema), eventCtrl.submitEventFeedback);
router.get('/certificates/me', eventCtrl.listMyCertificates);

// --- Intelligence (Radar, Opportunities, Pulse) ---
router.get('/intelligence/radar', intelCtrl.getSuccessRadar);
router.get('/intelligence/opportunities', intelCtrl.getOpportunities);
router.get('/intelligence/pulse', intelCtrl.getCampusPulse);

// --- Digital Skill Passport ---
router.get('/passport', passportCtrl.getMyPassport);
router.post('/passport/skills', validateBody(createSkillSchema), passportCtrl.addSkill);
router.delete('/passport/skills/:id', passportCtrl.deleteSkill);
router.post('/passport/achievements', validateBody(createAchievementSchema), passportCtrl.addAchievement);
router.get(
  '/passport/pending-verifications',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  passportCtrl.listPendingVerifications
);
router.patch(
  '/passport/skills/:id/verify',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(verifyPassportSchema),
  passportCtrl.verifySkill
);
router.patch(
  '/passport/achievements/:id/verify',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(verifyPassportSchema),
  passportCtrl.verifyAchievement
);

// --- Collaborative Project Studio ---
router.get('/projects', projectCtrl.listProjects);
router.post('/projects', validateBody(createProjectSchema), projectCtrl.createProject);
router.get('/projects/:id', projectCtrl.getProjectDetail);
router.delete('/projects/:id', projectCtrl.deleteProject);
router.post('/projects/:id/join', projectCtrl.joinProject);
router.post('/projects/:id/tasks', validateBody(createProjectTaskSchema), projectCtrl.addProjectTask);
router.patch('/projects/tasks/:taskId', validateBody(updateProjectTaskSchema), projectCtrl.updateProjectTask);
router.delete('/projects/tasks/:taskId', projectCtrl.deleteProjectTask);
router.post('/projects/:id/milestones', validateBody(createMilestoneSchema), projectCtrl.addMilestone);
router.post('/projects/:id/comments', validateBody(createProjectCommentSchema), projectCtrl.addProjectComment);
router.post('/projects/:id/request-mentor', projectCtrl.requestMentor);

// --- Campus Community & Knowledge Network ---
router.get('/discussions', communityCtrl.listDiscussions);
router.post('/discussions', validateBody(createDiscussionSchema), communityCtrl.createDiscussion);
router.get('/discussions/:id', communityCtrl.getDiscussionDetail);
router.post('/discussions/:id/upvote', communityCtrl.toggleDiscussionUpvote);
router.post('/discussions/:id/comments', communityCtrl.addDiscussionComment);
router.post('/discussions/:id/report', communityCtrl.reportDiscussion);
router.patch(
  '/discussions/:id/moderate',
  authorize('DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  communityCtrl.moderateDiscussion
);

// --- Smart Campus Helpdesk ---
router.get('/tickets', helpdeskCtrl.listTickets);
router.post('/tickets', validateBody(createTicketSchema), helpdeskCtrl.createTicket);
router.get('/tickets/:id', helpdeskCtrl.getTicketDetail);
router.patch('/tickets/:id/status', validateBody(updateTicketStatusSchema), helpdeskCtrl.updateTicketStatus);
router.post('/tickets/:id/comments', helpdeskCtrl.addTicketComment);
router.post('/tickets/:id/feedback', helpdeskCtrl.submitTicketFeedback);

// --- Campus Operations (Wallet, Queue, Map, Knowledge, Feedback, Emergency, Search, Alerts) ---
router.get('/wallet', opsCtrl.getWallet);
router.post('/wallet/redeem', opsCtrl.redeemWalletPoints);

router.get('/queues', opsCtrl.listQueues);
router.post('/queues', validateBody(createQueueTokenSchema), opsCtrl.createQueueToken);
router.patch('/queues/:id/status', opsCtrl.updateQueueTokenStatus);

router.get('/rooms', opsCtrl.listRooms);

router.get('/knowledge', opsCtrl.listKnowledgeDocs);
router.post(
  '/knowledge',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createKnowledgeDocSchema),
  opsCtrl.createKnowledgeDoc
);
router.post('/knowledge/ask', opsCtrl.askKnowledgeAssistant);

router.get('/feedback', opsCtrl.listFeedbackIdeas);
router.post('/feedback', validateBody(createFeedbackIdeaSchema), opsCtrl.createFeedbackIdea);
router.post('/feedback/:id/vote', opsCtrl.toggleVoteIdea);
router.patch(
  '/feedback/:id/review',
  authorize('DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  opsCtrl.reviewFeedbackIdea
);

router.get('/emergency', opsCtrl.listEmergencyAlerts);
router.post(
  '/emergency',
  authorize('ADMIN', 'SUPER_ADMIN'),
  validateBody(createEmergencyAlertSchema),
  opsCtrl.createEmergencyAlert
);
router.post('/emergency/:id/acknowledge', opsCtrl.acknowledgeEmergencyAlert);

router.get('/announcements', opsCtrl.listAnnouncements);
router.post(
  '/announcements',
  authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createAnnouncementSchema),
  opsCtrl.createAnnouncement
);

router.get('/notifications', opsCtrl.listNotifications);
router.patch('/notifications/:id/read', opsCtrl.markNotificationRead);

router.get('/search', opsCtrl.globalSearch);

// --- Administration & Governance ---
router.get('/departments', adminCtrl.listDepartments);
router.post(
  '/departments',
  authorize('ADMIN', 'SUPER_ADMIN'),
  validateBody(createDepartmentSchema),
  adminCtrl.createDepartment
);

router.get('/admin/institution', authorize('DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'), adminCtrl.getInstitution);
router.patch('/admin/institution', authorize('ADMIN', 'SUPER_ADMIN'), adminCtrl.updateInstitution);
router.get('/admin/users', authorize('FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'), adminCtrl.listUsers);
router.patch('/admin/users/:id', authorize('ADMIN', 'SUPER_ADMIN'), adminCtrl.updateUserRoleOrStatus);
router.get('/admin/audit-logs', authorize('ADMIN', 'SUPER_ADMIN'), adminCtrl.listAuditLogs);

export default router;
