import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../types/index.js';

export interface ITicket extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  ticketCode: string;
  reporterId: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  locationLabel: string;
  roomId?: Types.ObjectId;
  slaDueAt: Date;
  escalated: boolean;
  resolutionNotes?: string;
  feedbackRating?: number;
  feedbackComment?: string;
  history: {
    status: TicketStatus;
    note: string;
    changedBy: Types.ObjectId;
    changedAt: Date;
  }[];
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    ticketCode: { type: String, required: true, unique: true, uppercase: true },
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, maxlength: 3000 },
    category: { type: String, enum: TICKET_CATEGORIES, default: 'OTHER', index: true },
    priority: { type: String, enum: TICKET_PRIORITIES, default: 'MEDIUM', index: true },
    status: { type: String, enum: TICKET_STATUSES, default: 'OPEN', index: true },
    locationLabel: { type: String, default: 'Main Campus', maxlength: 160 },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room' },
    slaDueAt: { type: Date, required: true },
    escalated: { type: Boolean, default: false },
    resolutionNotes: { type: String, maxlength: 2000 },
    feedbackRating: { type: Number, min: 1, max: 5 },
    feedbackComment: { type: String, maxlength: 500 },
    history: [
      {
        status: { type: String, enum: TICKET_STATUSES, required: true },
        note: { type: String, default: '' },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
      },
    ],
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

ticketSchema.index({ title: 'text', description: 'text', ticketCode: 'text' });

export const Ticket = mongoose.model<ITicket>('Ticket', ticketSchema);

export interface ITicketComment extends Document {
  institutionId: Types.ObjectId;
  ticketId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  isInternal: boolean;
  createdAt: Date;
}

const ticketCommentSchema = new Schema<ITicketComment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, maxlength: 2000 },
    isInternal: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const TicketComment = mongoose.model<ITicketComment>('TicketComment', ticketCommentSchema);
