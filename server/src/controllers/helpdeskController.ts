import { Request, Response } from 'express';
import { Institution, Ticket, TicketComment } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { generateCode } from '../utils/sanitize.js';
import { createNotification } from '../services/notificationService.js';
import { emitToRoom } from '../services/socketService.js';

export const listTickets = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const filter: Record<string, unknown> = { institutionId };

  if (role === 'STUDENT') {
    filter.reporterId = userId;
  }
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.priority) filter.priority = String(req.query.priority);
  if (req.query.category) filter.category = String(req.query.category);

  const tickets = await Ticket.find(filter)
    .populate('reporterId', 'fullName institutionalId email')
    .populate('assignedTo', 'fullName role')
    .populate('departmentId', 'name code')
    .sort({ createdAt: -1 });

  sendSuccess(res, tickets, 'Helpdesk tickets retrieved');
});

export const getTicketDetail = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const ticket = await Ticket.findOne({ _id: req.params.id, institutionId })
    .populate('reporterId', 'fullName institutionalId email')
    .populate('assignedTo', 'fullName role email')
    .populate('history.changedBy', 'fullName role');
  if (!ticket) throw notFound('Ticket not found');

  if (role === 'STUDENT' && ticket.reporterId._id.toString() !== userId) {
    throw forbidden('You can only view your own helpdesk tickets');
  }

  const commentFilter: Record<string, unknown> = { ticketId: ticket._id };
  if (role === 'STUDENT') commentFilter.isInternal = false;

  const comments = await TicketComment.find(commentFilter)
    .populate('authorId', 'fullName role')
    .sort({ createdAt: 1 });

  sendSuccess(res, { ticket, comments });
});

export const createTicket = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, departmentId } = req.user!;
  const inst = await Institution.findById(institutionId);
  const slaMap = inst?.policies.ticketSlaHours || { LOW: 72, MEDIUM: 48, HIGH: 24, CRITICAL: 6 };
  const priority = req.body.priority as keyof typeof slaMap;
  const slaHours = slaMap[priority] ?? 48;

  const ticket = await Ticket.create({
    ...req.body,
    institutionId,
    departmentId: req.body.departmentId || departmentId,
    reporterId: userId,
    ticketCode: generateCode('HLP', 8),
    status: 'OPEN',
    slaDueAt: new Date(Date.now() + slaHours * 3600000),
    history: [
      {
        status: 'OPEN',
        note: 'Ticket created via Smart Campus Helpdesk',
        changedBy: userId,
        changedAt: new Date(),
      },
    ],
  });

  sendSuccess(res, ticket, `Ticket ${ticket.ticketCode} created`, 201);
});

export const updateTicketStatus = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const ticket = await Ticket.findOne({ _id: req.params.id, institutionId });
  if (!ticket) throw notFound('Ticket not found');

  // Students can only reopen or close their own resolved ticket
  if (role === 'STUDENT') {
    if (ticket.reporterId.toString() !== userId || !['REOPENED', 'CLOSED'].includes(req.body.status)) {
      throw forbidden('Students may only reopen or close their own tickets');
    }
  }

  ticket.status = req.body.status;
  if (req.body.assignedTo) ticket.assignedTo = req.body.assignedTo;
  if (req.body.resolutionNotes) ticket.resolutionNotes = req.body.resolutionNotes;
  if (typeof req.body.escalated === 'boolean') ticket.escalated = req.body.escalated;
  if (req.body.status === 'RESOLVED') ticket.resolvedAt = new Date();

  ticket.history.push({
    status: req.body.status,
    note: req.body.note || `Status changed to ${req.body.status}`,
    changedBy: userId as unknown as typeof ticket.history[0]['changedBy'],
    changedAt: new Date(),
  });
  await ticket.save();

  await createNotification({
    institutionId,
    userId: ticket.reporterId,
    title: `Helpdesk Update: ${ticket.ticketCode}`,
    message: `Your ticket "${ticket.title}" is now ${ticket.status}.`,
    type: 'TICKET',
    link: '/app/helpdesk',
  });

  emitToRoom(`ticket:${ticket._id}`, 'ticket:updated', ticket.toJSON());
  sendSuccess(res, ticket, 'Ticket updated');
});

export const addTicketComment = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const ticket = await Ticket.findOne({ _id: req.params.id, institutionId });
  if (!ticket) throw notFound('Ticket not found');
  if (role === 'STUDENT' && ticket.reporterId.toString() !== userId) throw forbidden();

  const comment = await TicketComment.create({
    institutionId,
    ticketId: ticket._id,
    authorId: userId,
    content: req.body.content,
    isInternal: role !== 'STUDENT' && Boolean(req.body.isInternal),
  });
  const populated = await TicketComment.findById(comment._id).populate('authorId', 'fullName role');
  emitToRoom(`ticket:${ticket._id}`, 'ticket:comment', populated);
  sendSuccess(res, populated, 'Comment added', 201);
});

export const submitTicketFeedback = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const ticket = await Ticket.findOne({ _id: req.params.id, institutionId, reporterId: userId });
  if (!ticket) throw notFound('Ticket not found');
  ticket.feedbackRating = req.body.rating;
  ticket.feedbackComment = req.body.comment || '';
  await ticket.save();
  sendSuccess(res, ticket, 'Feedback recorded');
});
