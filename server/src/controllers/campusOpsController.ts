import mongoose from 'mongoose';
import { Request, Response } from 'express';
import {
  Announcement,
  Assignment,
  Course,
  Discussion,
  EmergencyAlert,
  Event,
  FeedbackIdea,
  KnowledgeDocument,
  Notification,
  Project,
  Resource,
  Room,
  ServiceQueue,
  Skill,
  Achievement,
  Ticket,
  User,
  WalletTransaction,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { escapeRegex, generateCode } from '../utils/sanitize.js';
import { estimateQueueWaitMinutes } from '../services/intelligenceService.js';
import { broadcastInstitutionEvent, createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';

// --- Digital Campus Wallet (Non-Financial Participation Credits) ---
export const getWallet = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const [user, transactions] = await Promise.all([
    User.findById(userId).select('walletBalance fullName institutionalId'),
    WalletTransaction.find({ institutionId, userId }).sort({ createdAt: -1 }).limit(50),
  ]);
  sendSuccess(res, {
    disclaimer:
      'Non-financial campus participation and service credit ledger. Does not represent money, banking, or currency.',
    balance: user?.walletBalance ?? 0,
    transactions,
  });
});

export const redeemWalletPoints = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const points = Number(req.body.points);
  const rewardLabel = String(req.body.rewardLabel || 'Campus Perk');
  if (!Number.isFinite(points) || points <= 0) {
    throw badRequest('Points to redeem must be a positive number');
  }

  const updated = await User.findOneAndUpdate(
    { _id: userId, institutionId, walletBalance: { $gte: points } },
    { $inc: { walletBalance: -points } },
    { new: true }
  );
  if (!updated) throw badRequest('Insufficient campus participation credits');

  const tx = await WalletTransaction.create({
    institutionId,
    userId,
    type: 'REDEEMED',
    points: -points,
    balanceAfter: updated.walletBalance,
    category: 'REWARD',
    description: `Redeemed non-monetary campus benefit: ${rewardLabel}`,
  });
  sendSuccess(res, { balance: updated.walletBalance, transaction: tx }, 'Credits redeemed');
});

// --- Smart Queue & Service Booking ---
export const listQueues = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const filter: Record<string, unknown> = { institutionId };
  if (req.query.serviceName) filter.serviceName = String(req.query.serviceName);
  // Privacy: students only see their own token records + anonymized aggregate service counts
  if (role === 'STUDENT') {
    filter.userId = userId;
  }

  const tokens = await ServiceQueue.find(filter)
    .populate('userId', 'fullName institutionalId')
    .sort({ createdAt: -1 })
    .limit(60);

  const summary = await ServiceQueue.aggregate([
    {
      $match: {
        institutionId: new mongoose.Types.ObjectId(institutionId),
        status: { $in: ['WAITING', 'CALLED', 'SERVING'] },
      },
    },
    { $group: { _id: '$serviceName', activeCount: { $sum: 1 } } },
  ]);

  sendSuccess(res, { tokens, summary });
});

export const createQueueToken = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const { serviceName, purpose } = req.body;
  const est = await estimateQueueWaitMinutes(institutionId, serviceName);
  const prefix = serviceName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'SRV';
  const tokenNumber = generateCode(prefix, 4);

  const entry = await ServiceQueue.create({
    institutionId,
    userId,
    serviceName,
    tokenNumber,
    purpose,
    status: 'WAITING',
    estimatedWaitMinutes: est,
  });

  broadcastInstitutionEvent(institutionId, 'queue:updated', { serviceName, entry });
  sendSuccess(res, entry, `Queue token ${tokenNumber} issued (estimated wait ~${est} min)`, 201);
});

export const updateQueueTokenStatus = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const entry = await ServiceQueue.findOne({ _id: req.params.id, institutionId });
  if (!entry) throw notFound('Queue token not found');

  const isStaff = ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(role);
  if (!isStaff && (entry.userId.toString() !== userId || req.body.status !== 'CANCELLED')) {
    throw badRequest('Students may only cancel their own queue tokens');
  }

  entry.status = req.body.status;
  if (req.body.status === 'CALLED') entry.calledAt = new Date();
  if (req.body.status === 'COMPLETED') entry.completedAt = new Date();
  if (isStaff) entry.staffId = userId as unknown as typeof entry.staffId;
  await entry.save();

  await createNotification({
    institutionId,
    userId: entry.userId,
    title: `Queue Token ${entry.tokenNumber}: ${entry.status}`,
    message: `${entry.serviceName} desk updated your token status.`,
    type: 'QUEUE',
    link: '/app/services',
  });
  broadcastInstitutionEvent(institutionId, 'queue:updated', { serviceName: entry.serviceName, entry });
  sendSuccess(res, entry, 'Queue token updated');
});

// --- Campus Digital Twin (Rooms & Mapped Services) ---
export const listRooms = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const [rooms, activeEvents, openTickets] = await Promise.all([
    Room.find({ institutionId }).populate('departmentId', 'name code').sort({ building: 1, code: 1 }),
    Event.find({ institutionId, status: 'APPROVED', roomId: { $exists: true } }).select('title roomId startDate category'),
    Ticket.find({
      institutionId,
      roomId: { $exists: true },
      status: { $in: ['OPEN', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'] },
    }).select('title roomId priority ticketCode status'),
  ]);

  const enriched = rooms.map((room) => ({
    ...room.toJSON(),
    activeEvents: activeEvents.filter((e) => e.roomId?.toString() === room._id.toString()),
    openTickets: openTickets.filter((t) => t.roomId?.toString() === room._id.toString()),
  }));
  sendSuccess(res, enriched, 'Campus Digital Twin locations retrieved');
});

// --- Institutional Knowledge Hub & Grounded Knowledge Assistant ---
export const listKnowledgeDocs = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const filter: Record<string, unknown> = { institutionId, status: 'PUBLISHED' };
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ title: rx }, { content: rx }, { tags: rx }];
  }
  const docs = await KnowledgeDocument.find(filter)
    .populate('authorId', 'fullName role')
    .sort({ updatedAt: -1 });
  sendSuccess(res, docs);
});

export const createKnowledgeDoc = asyncHandler(async (req: Request, res: Response) => {
  const doc = await KnowledgeDocument.create({
    ...req.body,
    institutionId: req.user!.institutionId,
    authorId: req.user!.userId,
    version: 1,
    versionHistory: [{ version: 1, summary: 'Initial publication', updatedBy: req.user!.userId, updatedAt: new Date() }],
  });
  sendSuccess(res, doc, 'Knowledge document published', 201);
});

export const askKnowledgeAssistant = asyncHandler(async (req: Request, res: Response) => {
  const question = String(req.body.question || '').trim();
  if (question.length < 3) throw badRequest('Please enter a question');

  const stopWords = new Set([
    'the', 'what', 'is', 'are', 'for', 'and', 'how', 'can', 'about', 'does', 'with', 'your', 'our',
    'policy', 'policies', 'rule', 'rules', 'guide', 'guideline', 'guidelines', 'document', 'campus',
    'college', 'university', 'info', 'information', 'tell', 'please', 'explain',
  ]);
  const tokens = question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  const docs = await KnowledgeDocument.find({
    institutionId: req.user!.institutionId,
    status: 'PUBLISHED',
  });

  const scored = docs
    .map((doc) => {
      const hay = `${doc.title} ${doc.content} ${doc.tags.join(' ')} ${doc.category}`.toLowerCase();
      let score = 0;
      const matched: string[] = [];
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          score += doc.title.toLowerCase().includes(tok) ? 3 : 1;
          matched.push(tok);
        }
      }
      return { doc, score, matched };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (scored.length === 0) {
    return sendSuccess(res, {
      grounded: false,
      answer:
        'No verified institutional document matched your question. To avoid fabricating policy details, please check with your Department Administration Office or submit a Smart Helpdesk request.',
      sources: [],
    });
  }

  const top = scored[0].doc;
  sendSuccess(res, {
    grounded: true,
    answer: `Based on official institutional record "${top.title}" (v${top.version}): ${top.content}`,
    sources: scored.map((s) => ({
      _id: s.doc._id,
      title: s.doc.title,
      category: s.doc.category,
      version: s.doc.version,
      matchedTerms: [...new Set(s.matched)],
    })),
  });
});

// --- Campus Feedback & Improvement Lab ---
export const listFeedbackIdeas = asyncHandler(async (req: Request, res: Response) => {
  const ideas = await FeedbackIdea.find({ institutionId: req.user!.institutionId })
    .populate('authorId', 'fullName role')
    .sort({ createdAt: -1 });
  sendSuccess(res, ideas);
});

export const createFeedbackIdea = asyncHandler(async (req: Request, res: Response) => {
  const idea = await FeedbackIdea.create({
    ...req.body,
    institutionId: req.user!.institutionId,
    authorId: req.user!.userId,
    votes: [req.user!.userId],
  });
  sendSuccess(res, idea, 'Improvement suggestion submitted', 201);
});

export const toggleVoteIdea = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const idea = await FeedbackIdea.findOne({ _id: req.params.id, institutionId });
  if (!idea) throw notFound('Suggestion not found');
  const idx = idea.votes.findIndex((v) => v.toString() === userId);
  if (idx >= 0) idea.votes.splice(idx, 1);
  else idea.votes.push(userId as unknown as typeof idea.votes[0]);
  await idea.save();
  sendSuccess(res, { votes: idea.votes.length, voted: idx < 0 });
});

export const reviewFeedbackIdea = asyncHandler(async (req: Request, res: Response) => {
  const idea = await FeedbackIdea.findOne({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
  });
  if (!idea) throw notFound('Suggestion not found');
  if (req.body.status) idea.status = req.body.status;
  if (req.body.adminResponse !== undefined) idea.adminResponse = req.body.adminResponse;
  await idea.save();
  sendSuccess(res, idea, 'Feedback status updated');
});

// --- Emergency Information Centre ---
export const listEmergencyAlerts = asyncHandler(async (req: Request, res: Response) => {
  const alerts = await EmergencyAlert.find({
    institutionId: req.user!.institutionId,
    isActive: true,
  })
    .populate('createdBy', 'fullName role')
    .sort({ createdAt: -1 });
  sendSuccess(res, alerts);
});

export const createEmergencyAlert = asyncHandler(async (req: Request, res: Response) => {
  const alert = await EmergencyAlert.create({
    ...req.body,
    institutionId: req.user!.institutionId,
    createdBy: req.user!.userId,
    verificationStatus: 'VERIFIED_INSTITUTIONAL',
    isDemo: false,
  });
  broadcastInstitutionEvent(req.user!.institutionId, 'emergency:alert', alert);
  await recordAudit({
    institutionId: req.user!.institutionId,
    actorId: req.user!.userId,
    actorRole: req.user!.role,
    action: 'EMERGENCY_ALERT_PUBLISHED',
    resourceType: 'EmergencyAlert',
    resourceId: alert._id.toString(),
  });
  sendSuccess(res, alert, 'Official notice published', 201);
});

export const acknowledgeEmergencyAlert = asyncHandler(async (req: Request, res: Response) => {
  const alert = await EmergencyAlert.findOneAndUpdate(
    { _id: req.params.id, institutionId: req.user!.institutionId },
    { $addToSet: { acknowledgedBy: req.user!.userId } },
    { new: true }
  );
  if (!alert) throw notFound('Alert not found');
  sendSuccess(res, { acknowledged: true, totalAcknowledged: alert.acknowledgedBy.length });
});

// --- Announcements & Notifications ---
export const listAnnouncements = asyncHandler(async (req: Request, res: Response) => {
  const items = await Announcement.find({
    institutionId: req.user!.institutionId,
    targetRoles: req.user!.role,
  })
    .populate('authorId', 'fullName role')
    .sort({ isPinned: -1, createdAt: -1 })
    .limit(30);
  sendSuccess(res, items);
});

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const item = await Announcement.create({
    ...req.body,
    institutionId: req.user!.institutionId,
    authorId: req.user!.userId,
  });
  broadcastInstitutionEvent(req.user!.institutionId, 'announcement:created', item);
  sendSuccess(res, item, 'Announcement published', 201);
});

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const items = await Notification.find({
    institutionId: req.user!.institutionId,
    userId: req.user!.userId,
  })
    .sort({ createdAt: -1 })
    .limit(40);
  const unreadCount = items.filter((n) => !n.isRead).length;
  sendSuccess(res, { items, unreadCount });
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  if (req.params.id === 'all') {
    await Notification.updateMany(
      { institutionId: req.user!.institutionId, userId: req.user!.userId, isRead: false },
      { isRead: true }
    );
    return sendSuccess(res, null, 'All notifications marked read');
  }
  await Notification.findOneAndUpdate(
    { _id: req.params.id, institutionId: req.user!.institutionId, userId: req.user!.userId },
    { isRead: true }
  );
  sendSuccess(res, null, 'Notification marked read');
});

// --- Permission-Aware Global Search ---
export const globalSearch = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return sendSuccess(res, { courses: [], assignments: [], events: [], resources: [], announcements: [], discussions: [], projects: [], knowledge: [] });
  }
  const rx = new RegExp(escapeRegex(q), 'i');
  const { institutionId, userId, role } = req.user!;

  const projectFilter: Record<string, unknown> = {
    institutionId,
    $and: [
      { $or: [{ title: rx }, { description: rx }, { requiredSkills: rx }] },
      ...(['ADMIN', 'SUPER_ADMIN'].includes(role)
        ? []
        : [{ $or: [{ visibility: 'PUBLIC' }, { ownerId: userId }, { 'members.userId': userId }] }]),
    ],
  };

  const [courses, assignments, events, resources, announcements, discussions, projects, knowledge] =
    await Promise.all([
      Course.find({ institutionId, $or: [{ title: rx }, { code: rx }, { description: rx }] }).limit(5).select('code title semester'),
      Assignment.find({ institutionId, $or: [{ title: rx }, { description: rx }] }).limit(5).select('title dueDate courseId'),
      Event.find({ institutionId, $or: [{ title: rx }, { description: rx }, { category: rx }] }).limit(5).select('title category startDate venue'),
      Resource.find({ institutionId, $or: [{ title: rx }, { description: rx }, { tags: rx }] }).limit(5).select('title type url'),
      Announcement.find({ institutionId, targetRoles: role, $or: [{ title: rx }, { content: rx }] }).limit(5).select('title category createdAt'),
      Discussion.find({ institutionId, moderationStatus: { $ne: 'HIDDEN' }, $or: [{ title: rx }, { content: rx }] }).limit(5).select('title category type'),
      Project.find(projectFilter).limit(5).select('title category status'),
      KnowledgeDocument.find({ institutionId, status: 'PUBLISHED', $or: [{ title: rx }, { content: rx }] }).limit(5).select('title category version'),
    ]);

  sendSuccess(res, { courses, assignments, events, resources, announcements, discussions, projects, knowledge });
});

// --- Privacy Data Export ---
export const exportMyData = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const [user, skills, achievements, tickets, wallet] = await Promise.all([
    User.findById(userId).select('-passwordHash'),
    Skill.find({ institutionId, userId }),
    Achievement.find({ institutionId, userId }),
    Ticket.find({ institutionId, reporterId: userId }).select('ticketCode title category status createdAt'),
    WalletTransaction.find({ institutionId, userId }),
  ]);

  sendSuccess(res, {
    exportedAt: new Date().toISOString(),
    product: 'CAMPUS360 — Created by Pradeepto Dixit',
    profile: user,
    skills,
    achievements,
    tickets,
    walletTransactions: wallet,
  });
});
