# CAMPUS360 — Database Schema Reference

**Creator:** Pradeepto Dixit · **Engine:** MongoDB (Mongoose 8)

All collections enforce timestamps and `institutionId` tenant scoping where applicable.

| Collection | Key Indexes & Constraints | Purpose |
| :--- | :--- | :--- |
| `institutions` | `code` (unique) | Configurable institution identity, policies, SLA targets, categories |
| `departments` | `{ institutionId, code }` (unique) | Academic departments & buildings |
| `users` | `email` (unique), `{ institutionId, institutionalId }` (unique), text index | 5-tier RBAC users, privacy & accessibility preferences, wallet balance |
| `courses` | `{ institutionId, code, section, academicYear }` (unique), text index | Academic course catalog |
| `enrollments` | `{ courseId, studentId }` (unique) | Active/dropped enrollments, attendance rate, grades |
| `assignments` | `dueDate`, text index | Course assignments |
| `submissions` | `{ assignmentId, studentId }` (unique) | Student work, late flag, scores, feedback |
| `resources` | text index | Course learning materials & tags |
| `rooms` | `{ institutionId, code }` (unique) | Campus Digital Twin mapped rooms & coordinates |
| `schedules` | `{ institutionId, dayOfWeek, roomId }`, `{ institutionId, dayOfWeek, facultyId }` | Timetable entries for conflict detection |
| `events` | `qrCheckInCode` (unique), text index | Campus events, atomic capacity & waitlist counters |
| `eventregistrations` | `{ eventId, userId }` (unique) | Duplicate-safe registrations & attendance |
| `certificates` | `verificationCode` (unique) | Publicly verifiable credentials |
| `skills` | `{ userId, name }` (unique) | Skill Passport entries w/ verification tiers |
| `achievements` | `userId` | Achievement timeline & verification |
| `projects` | text index | Collaborative workspaces, members, milestones |
| `projecttasks` | `projectId` | Kanban task board entries |
| `discussions` | text index | Community posts, upvotes, moderation status |
| `discussioncomments` | `discussionId` | Thread replies & verified answers |
| `tickets` | `ticketCode` (unique), text index | Smart Helpdesk SLA tickets & status history |
| `ticketcomments` | `ticketId` | Public & internal staff ticket notes |
| `announcements` | `targetRoles`, `isPinned` | Institutional notices |
| `notifications` | `{ userId, isRead, createdAt }` | Persisted real-time alerts |
| `wallettransactions` | `userId` | Non-financial participation credit ledger |
| `servicequeues` | `{ institutionId, serviceName, status }` | Live service queue tokens & wait estimates |
| `knowledgedocuments` | text index | Versioned institutional policies & guides |
| `feedbackideas` | `institutionId` | Campus Feedback Lab suggestions & votes |
| `emergencyalerts` | `isActive` | Official safety notices & acknowledgments |
| `auditlogs` | `createdAt` desc | Immutable governance & security audit trail |
