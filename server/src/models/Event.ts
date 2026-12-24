import mongoose, { Document, Schema, Types } from 'mongoose';
import { EVENT_STATUSES, EventStatus } from '../types/index.js';

export interface IEvent extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  organizerId: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  venue: string;
  roomId?: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  registrationDeadline: Date;
  capacity: number;
  registeredCount: number;
  waitlistCount: number;
  tags: string[];
  status: EventStatus;
  creditPoints: number;
  issueCertificate: boolean;
  bannerUrl?: string;
  qrCheckInCode: string;
  feedbackEntries: {
    userId: Types.ObjectId;
    rating: number;
    comment: string;
    createdAt: Date;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    organizerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, maxlength: 3000 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    venue: { type: String, required: true, trim: true, maxlength: 160 },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room' },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    registrationDeadline: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    registeredCount: { type: Number, default: 0, min: 0 },
    waitlistCount: { type: Number, default: 0, min: 0 },
    tags: { type: [String], default: [] },
    status: { type: String, enum: EVENT_STATUSES, default: 'APPROVED', index: true },
    creditPoints: { type: Number, default: 25, min: 0, max: 500 },
    issueCertificate: { type: Boolean, default: true },
    bannerUrl: { type: String },
    qrCheckInCode: { type: String, required: true, unique: true },
    feedbackEntries: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        rating: { type: Number, min: 1, max: 5, required: true },
        comment: { type: String, maxlength: 500 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', description: 'text', category: 'text', tags: 'text' });

export const Event = mongoose.model<IEvent>('Event', eventSchema);

export interface IEventRegistration extends Document {
  institutionId: Types.ObjectId;
  eventId: Types.ObjectId;
  userId: Types.ObjectId;
  status: 'REGISTERED' | 'WAITLISTED' | 'ATTENDED' | 'CANCELLED';
  checkedInAt?: Date;
  certificateId?: Types.ObjectId;
  registeredAt: Date;
}

const eventRegistrationSchema = new Schema<IEventRegistration>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['REGISTERED', 'WAITLISTED', 'ATTENDED', 'CANCELLED'],
      default: 'REGISTERED',
    },
    checkedInAt: { type: Date },
    certificateId: { type: Schema.Types.ObjectId, ref: 'Certificate' },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

eventRegistrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });

export const EventRegistration = mongoose.model<IEventRegistration>(
  'EventRegistration',
  eventRegistrationSchema
);

export interface ICertificate extends Document {
  institutionId: Types.ObjectId;
  verificationCode: string;
  userId: Types.ObjectId;
  eventId?: Types.ObjectId;
  recipientName: string;
  institutionName: string;
  title: string;
  category: string;
  issuedBy: Types.ObjectId;
  issuedAt: Date;
  isPubliclyVerifiable: boolean;
  metadata?: Record<string, string>;
}

const certificateSchema = new Schema<ICertificate>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    verificationCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event' },
    recipientName: { type: String, required: true },
    institutionName: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'Participation' },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    issuedAt: { type: Date, default: Date.now },
    isPubliclyVerifiable: { type: Boolean, default: true },
    metadata: { type: Map, of: String },
  },
  { timestamps: true }
);

export const Certificate = mongoose.model<ICertificate>('Certificate', certificateSchema);
