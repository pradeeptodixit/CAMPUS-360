export const USER_ROLES = [
  'STUDENT',
  'FACULTY',
  'DEPARTMENT_ADMIN',
  'ADMIN',
  'SUPER_ADMIN',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  STUDENT: 1,
  FACULTY: 2,
  DEPARTMENT_ADMIN: 3,
  ADMIN: 4,
  SUPER_ADMIN: 5,
};

export const SKILL_VERIFICATION_STATUSES = [
  'SELF_REPORTED',
  'EVIDENCE_SUBMITTED',
  'VERIFIED',
  'REJECTED',
] as const;
export type SkillVerificationStatus = (typeof SKILL_VERIFICATION_STATUSES)[number];

export const TICKET_STATUSES = [
  'OPEN',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'REOPENED',
  'CLOSED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_CATEGORIES = [
  'INFRASTRUCTURE',
  'LABORATORY',
  'INTERNET',
  'LIBRARY',
  'CLASSROOM',
  'ADMINISTRATIVE',
  'IT_SUPPORT',
  'OTHER',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const EVENT_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED', 'COMPLETED'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export interface AuthPayload {
  userId: string;
  institutionId: string;
  departmentId?: string;
  role: UserRole;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthPayload;
      requestId?: string;
    }
  }
}
