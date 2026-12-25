import { z } from 'zod';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  USER_ROLES,
} from '../types/index.js';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  institutionalId: z.string().trim().min(3).max(40).optional(),
  departmentId: z.string().optional(),
  institutionCode: z.string().trim().optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  yearOfStudy: z.coerce.number().int().min(1).max(6).optional(),
  interests: z.array(z.string().trim().max(40)).max(15).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  bio: z.string().max(600).optional(),
  headline: z.string().max(160).optional(),
  interests: z.array(z.string().trim().max(40)).max(20).optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  yearOfStudy: z.coerce.number().int().min(1).max(6).optional(),
  section: z.string().max(8).optional(),
  privacySettings: z
    .object({
      profilePublic: z.boolean().optional(),
      showAchievementsPublic: z.boolean().optional(),
      showSkillsPublic: z.boolean().optional(),
      showEmailPublic: z.boolean().optional(),
      allowResourceHistoryRecommendations: z.boolean().optional(),
      emailNotifications: z.boolean().optional(),
      realtimeNotifications: z.boolean().optional(),
    })
    .optional(),
  accessibilityPreferences: z
    .object({
      language: z.enum(['en', 'hi']).optional(),
      highContrast: z.boolean().optional(),
      fontScale: z.number().min(0.9).max(1.3).optional(),
      reducedMotion: z.boolean().optional(),
    })
    .optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(16),
  description: z.string().max(500).optional(),
  building: z.string().max(100).optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
});

export const createCourseSchema = z.object({
  departmentId: z.string().min(1),
  code: z.string().trim().min(2).max(20),
  title: z.string().trim().min(3).max(160),
  description: z.string().max(1500).optional(),
  semester: z.coerce.number().int().min(1).max(12),
  section: z.string().max(8).default('A'),
  credits: z.coerce.number().int().min(1).max(8),
  facultyId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  syllabusSummary: z.string().max(2000).optional(),
});

export const createAssignmentSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(2000),
  instructions: z.string().max(3000).optional(),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid dueDate'),
  maxScore: z.coerce.number().min(1).max(1000).default(100),
  status: z.enum(['PUBLISHED', 'DRAFT', 'CLOSED']).optional(),
});

export const submitAssignmentSchema = z.object({
  content: z.string().trim().min(5).max(5000),
  attachmentUrl: z.string().max(500).optional(),
});

export const gradeSubmissionSchema = z.object({
  score: z.coerce.number().min(0),
  feedback: z.string().max(2000).optional(),
  status: z.enum(['GRADED', 'RESUBMIT_REQUESTED']).default('GRADED'),
});

export const createResourceSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(180),
  description: z.string().max(1000).optional(),
  type: z.enum(['NOTES', 'SLIDES', 'VIDEO', 'LINK', 'LAB_MANUAL', 'REFERENCE']).default('NOTES'),
  url: z.string().trim().min(1).max(500),
  tags: z.array(z.string()).optional(),
});

export const createScheduleSchema = z.object({
  departmentId: z.string().min(1),
  courseId: z.string().optional(),
  facultyId: z.string().min(1),
  roomId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  sessionType: z.enum(['LECTURE', 'LAB', 'TUTORIAL', 'EXAM', 'EVENT']).default('LECTURE'),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startMinutes: z.coerce.number().int().min(0).max(1439),
  endMinutes: z.coerce.number().int().min(1).max(1440),
  semester: z.coerce.number().int().min(1).max(12).default(1),
  section: z.string().max(8).default('A'),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(3000),
  category: z.string().trim().min(2).max(60),
  venue: z.string().trim().min(2).max(160),
  departmentId: z.string().optional(),
  roomId: z.string().optional(),
  startDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startDate'),
  endDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid endDate'),
  registrationDeadline: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid deadline'),
  capacity: z.coerce.number().int().min(1).max(10000),
  tags: z.array(z.string()).optional(),
  creditPoints: z.coerce.number().min(0).max(500).default(25),
  issueCertificate: z.boolean().default(true),
});

export const eventFeedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export const createSkillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(['TECHNICAL', 'SOFT', 'DOMAIN', 'RESEARCH', 'TOOLING']).default('TECHNICAL'),
  proficiency: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']).default('INTERMEDIATE'),
  evidenceUrl: z.string().max(500).optional(),
  evidenceNote: z.string().max(500).optional(),
});

export const createAchievementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().max(1000).optional(),
  category: z
    .enum(['COMPETITION', 'WORKSHOP', 'CERTIFICATION', 'RESEARCH', 'PROJECT', 'LEADERSHIP', 'HACKATHON'])
    .default('PROJECT'),
  achievedAt: z.string().optional(),
  evidenceUrl: z.string().max(500).optional(),
  isPublic: z.boolean().default(true),
});

export const verifyPassportSchema = z.object({
  verificationStatus: z.enum(['VERIFIED', 'REJECTED', 'EVIDENCE_SUBMITTED']),
  reviewerNotes: z.string().max(500).optional(),
});

export const createProjectSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(2500),
  category: z.string().max(80).default('Software Engineering'),
  visibility: z.enum(['PUBLIC', 'TEAM_ONLY']).default('PUBLIC'),
  requiredSkills: z.array(z.string()).default([]),
  departmentId: z.string().optional(),
});

export const createProjectTaskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().max(1000).optional(),
  assigneeId: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  dueDate: z.string().optional(),
});

export const updateProjectTaskSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  assigneeId: z.string().nullable().optional(),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(160),
  dueDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid dueDate'),
});

export const createProjectCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
});

export const createDiscussionSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(5).max(4000),
  category: z.string().trim().min(2).max(60).default('Programming'),
  type: z.enum(['QUESTION', 'DISCUSSION', 'STUDY_GROUP', 'RESOURCE_SHARE']).default('DISCUSSION'),
  tags: z.array(z.string()).optional(),
  courseId: z.string().optional(),
});

export const createTicketSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(3000),
  category: z.enum(TICKET_CATEGORIES).default('OTHER'),
  priority: z.enum(TICKET_PRIORITIES).default('MEDIUM'),
  locationLabel: z.string().max(160).default('Main Campus'),
  departmentId: z.string().optional(),
  roomId: z.string().optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES),
  note: z.string().max(500).optional(),
  assignedTo: z.string().optional(),
  resolutionNotes: z.string().max(2000).optional(),
  escalated: z.boolean().optional(),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(5).max(3000),
  category: z
    .enum(['ACADEMIC', 'EVENT', 'ADMINISTRATIVE', 'EXAM', 'OPPORTUNITY', 'GENERAL'])
    .default('GENERAL'),
  departmentId: z.string().optional(),
  courseId: z.string().optional(),
  targetRoles: z.array(z.enum(USER_ROLES)).optional(),
  isPinned: z.boolean().optional(),
});

export const createQueueTokenSchema = z.object({
  serviceName: z.string().trim().min(2).max(100),
  purpose: z.string().max(300).default('General inquiry'),
});

export const createKnowledgeDocSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().min(10).max(10000),
  category: z
    .enum(['POLICY', 'REGULATION', 'FAQ', 'GUIDE', 'FORM', 'DEPARTMENT', 'EXAM', 'NOTICE'])
    .default('GUIDE'),
  tags: z.array(z.string()).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
});

export const createFeedbackIdeaSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(10).max(2000),
  category: z
    .enum(['ACADEMICS', 'INFRASTRUCTURE', 'TECHNOLOGY', 'EVENTS', 'SERVICES', 'WELLBEING'])
    .default('SERVICES'),
});

export const createEmergencyAlertSchema = z.object({
  title: z.string().trim().min(3).max(180),
  message: z.string().trim().min(5).max(2000),
  severity: z.enum(['INFO', 'ADVISORY', 'URGENT', 'CRITICAL']).default('ADVISORY'),
  instructions: z.array(z.string()).default([]),
  contacts: z
    .array(z.object({ label: z.string(), phone: z.string(), note: z.string().optional() }))
    .default([]),
});
