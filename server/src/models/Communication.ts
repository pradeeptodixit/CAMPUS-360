import mongoose, { Document, Schema, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '../types/index.js';

export interface IAnnouncement extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  courseId?: Types.ObjectId;
  authorId: Types.ObjectId;
  title: string;
  content: string;
  category: 'ACADEMIC' | 'EVENT' | 'ADMINISTRATIVE' | 'EXAM' | 'OPPORTUNITY' | 'GENERAL';
  targetRoles: UserRole[];
  isPinned: boolean;
  expiresAt?: Date;
  createdAt: Date;
}

const announcementSchema = new Schema<IAnnouncement>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    content: { type: String, required: true, maxlength: 3000 },
    category: {
      type: String,
      enum: ['ACADEMIC', 'EVENT', 'ADMINISTRATIVE', 'EXAM', 'OPPORTUNITY', 'GENERAL'],
      default: 'GENERAL',
    },
    targetRoles: { type: [String], enum: USER_ROLES, default: [...USER_ROLES] },
    isPinned: { type: Boolean, default: false },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

announcementSchema.index({ title: 'text', content: 'text' });

export const Announcement = mongoose.model<IAnnouncement>('Announcement', announcementSchema);

export interface INotification extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  message: string;
  type: 'ASSIGNMENT' | 'EVENT' | 'TICKET' | 'PROJECT' | 'ANNOUNCEMENT' | 'CERTIFICATE' | 'QUEUE' | 'EMERGENCY' | 'SYSTEM';
  link?: string;
  isRead: boolean;
  metadata?: Record<string, string>;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, maxlength: 160 },
    message: { type: String, required: true, maxlength: 600 },
    type: {
      type: String,
      enum: ['ASSIGNMENT', 'EVENT', 'TICKET', 'PROJECT', 'ANNOUNCEMENT', 'CERTIFICATE', 'QUEUE', 'EMERGENCY', 'SYSTEM'],
      default: 'SYSTEM',
    },
    link: { type: String, maxlength: 300 },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: Map, of: String },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
