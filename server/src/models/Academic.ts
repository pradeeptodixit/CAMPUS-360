import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAssignment extends Document {
  institutionId: Types.ObjectId;
  courseId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  description: string;
  instructions: string;
  dueDate: Date;
  maxScore: number;
  status: 'PUBLISHED' | 'CLOSED' | 'DRAFT';
  attachments: { name: string; url: string }[];
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<IAssignment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, maxlength: 2000 },
    instructions: { type: String, default: '', maxlength: 3000 },
    dueDate: { type: Date, required: true, index: true },
    maxScore: { type: Number, default: 100, min: 1, max: 1000 },
    status: { type: String, enum: ['PUBLISHED', 'CLOSED', 'DRAFT'], default: 'PUBLISHED' },
    attachments: [{ name: String, url: String }],
  },
  { timestamps: true }
);

assignmentSchema.index({ title: 'text', description: 'text' });

export const Assignment = mongoose.model<IAssignment>('Assignment', assignmentSchema);

export interface ISubmission extends Document {
  institutionId: Types.ObjectId;
  assignmentId: Types.ObjectId;
  courseId: Types.ObjectId;
  studentId: Types.ObjectId;
  content: string;
  attachmentUrl?: string;
  submittedAt: Date;
  isLate: boolean;
  status: 'SUBMITTED' | 'GRADED' | 'RESUBMIT_REQUESTED';
  score?: number;
  feedback?: string;
  gradedBy?: Types.ObjectId;
  gradedAt?: Date;
}

const submissionSchema = new Schema<ISubmission>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    content: { type: String, required: true, maxlength: 5000 },
    attachmentUrl: { type: String, maxlength: 500 },
    submittedAt: { type: Date, default: Date.now },
    isLate: { type: Boolean, default: false },
    status: { type: String, enum: ['SUBMITTED', 'GRADED', 'RESUBMIT_REQUESTED'], default: 'SUBMITTED' },
    score: { type: Number, min: 0 },
    feedback: { type: String, maxlength: 2000 },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    gradedAt: { type: Date },
  },
  { timestamps: true }
);

submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export const Submission = mongoose.model<ISubmission>('Submission', submissionSchema);

export interface IResource extends Document {
  institutionId: Types.ObjectId;
  courseId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  title: string;
  description: string;
  type: 'NOTES' | 'SLIDES' | 'VIDEO' | 'LINK' | 'LAB_MANUAL' | 'REFERENCE';
  url: string;
  tags: string[];
  accessCount: number;
  createdAt: Date;
}

const resourceSchema = new Schema<IResource>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', maxlength: 1000 },
    type: {
      type: String,
      enum: ['NOTES', 'SLIDES', 'VIDEO', 'LINK', 'LAB_MANUAL', 'REFERENCE'],
      default: 'NOTES',
    },
    url: { type: String, required: true, maxlength: 500 },
    tags: { type: [String], default: [] },
    accessCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

resourceSchema.index({ title: 'text', description: 'text', tags: 'text' });

export const Resource = mongoose.model<IResource>('Resource', resourceSchema);
