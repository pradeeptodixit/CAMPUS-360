import { Request, Response } from 'express';
import QRCode from 'qrcode';
import {
  Certificate,
  Event,
  EventRegistration,
  Institution,
  User,
  WalletTransaction,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError.js';
import { escapeRegex, generateCode } from '../utils/sanitize.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { broadcastInstitutionEvent, createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';

export const listEvents = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20);
  const filter: Record<string, unknown> = { institutionId };

  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { category: rx }, { tags: rx }];
  }

  const [events, total, myRegs] = await Promise.all([
    Event.find(filter)
      .populate('organizerId', 'fullName role')
      .populate('departmentId', 'name code')
      .sort({ startDate: 1 })
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
    EventRegistration.find({ institutionId, userId }),
  ]);

  const regMap = new Map(myRegs.map((r) => [r.eventId.toString(), r]));
  const enriched = events.map((ev) => ({
    ...ev.toJSON(),
    myRegistration: regMap.get(ev._id.toString()) || null,
  }));

  sendSuccess(res, enriched, 'Events retrieved', 200, buildPaginationMeta(total, page, limit));
});

export const createEvent = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);
  const registrationDeadline = new Date(req.body.registrationDeadline);

  if (endDate <= startDate) {
    throw badRequest('Event end date must be after start date');
  }
  if (registrationDeadline > endDate) {
    throw badRequest('Registration deadline cannot be after event end date');
  }

  const isPrivileged = ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(role);
  const event = await Event.create({
    ...req.body,
    institutionId,
    organizerId: userId,
    startDate,
    endDate,
    registrationDeadline,
    status: isPrivileged ? 'APPROVED' : 'PENDING_APPROVAL',
    qrCheckInCode: generateCode('QR', 10),
  });

  if (event.status === 'APPROVED') {
    broadcastInstitutionEvent(institutionId, 'event:created', {
      _id: event._id,
      title: event.title,
      category: event.category,
      startDate: event.startDate,
    });
  }

  await recordAudit({
    institutionId,
    actorId: userId,
    actorRole: role,
    action: 'EVENT_CREATED',
    resourceType: 'Event',
    resourceId: event._id.toString(),
  });

  sendSuccess(
    res,
    event,
    isPrivileged ? 'Event published successfully' : 'Event proposal submitted for administrative approval',
    201
  );
});

export const approveEvent = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const event = await Event.findOne({ _id: req.params.id, institutionId });
  if (!event) throw notFound('Event not found');

  event.status = req.body.status === 'CANCELLED' ? 'CANCELLED' : 'APPROVED';
  await event.save();

  await recordAudit({
    institutionId,
    actorId: userId,
    actorRole: role,
    action: `EVENT_${event.status}`,
    resourceType: 'Event',
    resourceId: event._id.toString(),
  });
  sendSuccess(res, event, `Event status updated to ${event.status}`);
});

export const registerForEvent = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const event = await Event.findOne({ _id: req.params.id, institutionId });
  if (!event) throw notFound('Event not found');
  if (event.status !== 'APPROVED') {
    throw badRequest('Registrations are only open for approved events');
  }
  if (new Date() > event.registrationDeadline) {
    throw badRequest('Registration deadline has passed');
  }

  const existing = await EventRegistration.findOne({ eventId: event._id, userId });
  if (existing && existing.status !== 'CANCELLED') {
    throw conflict('You are already registered or waitlisted for this event');
  }

  // Atomic capacity reservation to prevent overbooking under concurrency
  const reserved = await Event.findOneAndUpdate(
    { _id: event._id, $expr: { $lt: ['$registeredCount', '$capacity'] } },
    { $inc: { registeredCount: 1 } },
    { new: true }
  );

  let status: 'REGISTERED' | 'WAITLISTED' = 'WAITLISTED';
  if (reserved) {
    status = 'REGISTERED';
  } else {
    await Event.findByIdAndUpdate(event._id, { $inc: { waitlistCount: 1 } });
  }

  const registration = await EventRegistration.findOneAndUpdate(
    { eventId: event._id, userId },
    {
      institutionId,
      eventId: event._id,
      userId,
      status,
      registeredAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await createNotification({
    institutionId,
    userId,
    title: status === 'REGISTERED' ? `Registered: ${event.title}` : `Waitlisted: ${event.title}`,
    message:
      status === 'REGISTERED'
        ? `Your seat is confirmed at ${event.venue}.`
        : 'Event is currently at capacity. You have been added to the waitlist.',
    type: 'EVENT',
    link: '/app/events',
  });

  sendSuccess(
    res,
    registration,
    status === 'REGISTERED' ? 'Successfully registered for event' : 'Added to event waitlist',
    201
  );
});

export const getEventQr = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
  if (!event) throw notFound('Event not found');
  const dataUrl = await QRCode.toDataURL(event.qrCheckInCode, { width: 280, margin: 2 });
  sendSuccess(res, { qrCode: event.qrCheckInCode, qrDataUrl: dataUrl });
});

export const checkInAndIssueCertificate = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId, role } = req.user!;
  const event = await Event.findOne({ _id: req.params.id, institutionId });
  if (!event) throw notFound('Event not found');

  const isStaff = ['FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(role);
  if (req.body.qrCode && req.body.qrCode !== event.qrCheckInCode) {
    throw badRequest('Invalid QR check-in code for this event');
  }
  if (!isStaff && !req.body.qrCode) {
    throw forbidden('Provide a valid event QR check-in code');
  }

  const targetUserId = isStaff && req.body.userId ? req.body.userId : userId;
  const reg = await EventRegistration.findOne({ eventId: event._id, userId: targetUserId });
  if (!reg) throw notFound('Registration record not found');

  if (reg.status === 'ATTENDED' && reg.certificateId) {
    const existingCert = await Certificate.findById(reg.certificateId);
    return sendSuccess(res, { registration: reg, certificate: existingCert }, 'Already checked in');
  }

  reg.status = 'ATTENDED';
  reg.checkedInAt = new Date();

  let certificate = null;
  if (event.issueCertificate) {
    const [recipient, institution] = await Promise.all([
      User.findById(targetUserId),
      Institution.findById(institutionId),
    ]);
    certificate = await Certificate.create({
      institutionId,
      verificationCode: generateCode('C360', 10),
      userId: targetUserId,
      eventId: event._id,
      recipientName: recipient?.fullName || 'Participant',
      institutionName: institution?.name || 'CAMPUS360 Institution',
      title: `${event.title} — Participation Certificate`,
      category: event.category,
      issuedBy: userId,
      isPubliclyVerifiable: true,
    });
    reg.certificateId = certificate._id;

    await createNotification({
      institutionId,
      userId: targetUserId,
      title: 'Digital Certificate Issued',
      message: `Certificate ${certificate.verificationCode} is now verifiable in your Skill Passport.`,
      type: 'CERTIFICATE',
      link: '/app/passport',
    });
  }

  await reg.save();

  // Credit participation points to non-financial Campus Wallet
  if (event.creditPoints > 0) {
    const updatedUser = await User.findByIdAndUpdate(
      targetUserId,
      { $inc: { walletBalance: event.creditPoints } },
      { new: true }
    );
    await WalletTransaction.create({
      institutionId,
      userId: targetUserId,
      type: 'EARNED',
      points: event.creditPoints,
      balanceAfter: updatedUser?.walletBalance ?? event.creditPoints,
      category: 'EVENT',
      description: `Participation credit: ${event.title}`,
      referenceId: event._id.toString(),
    });
  }

  sendSuccess(res, { registration: reg, certificate }, 'Attendance verified successfully');
});

export const submitEventFeedback = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const event = await Event.findOne({ _id: req.params.id, institutionId });
  if (!event) throw notFound('Event not found');

  event.feedbackEntries = event.feedbackEntries.filter((f) => f.userId.toString() !== userId);
  event.feedbackEntries.push({
    userId: userId as unknown as typeof event.feedbackEntries[0]['userId'],
    rating: req.body.rating,
    comment: req.body.comment || '',
    createdAt: new Date(),
  });
  await event.save();
  sendSuccess(res, { count: event.feedbackEntries.length }, 'Event feedback recorded');
});

export const listMyCertificates = asyncHandler(async (req: Request, res: Response) => {
  const certs = await Certificate.find({
    institutionId: req.user!.institutionId,
    userId: req.user!.userId,
  }).sort({ issuedAt: -1 });
  sendSuccess(res, certs, 'Certificates retrieved');
});

export const verifyCertificatePublic = asyncHandler(async (req: Request, res: Response) => {
  const code = String(req.params.code).trim().toUpperCase();
  const cert = await Certificate.findOne({ verificationCode: code, isPubliclyVerifiable: true }).select(
    'verificationCode recipientName institutionName title category issuedAt'
  );
  if (!cert) {
    throw notFound('No verifiable certificate found matching this verification identifier');
  }
  sendSuccess(res, { verified: true, certificate: cert }, 'Certificate verified');
});
