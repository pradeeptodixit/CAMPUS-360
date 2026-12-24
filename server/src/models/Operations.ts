import mongoose, { Document, Schema, Types } from 'mongoose';

// Non-financial campus participation & service credit ledger
export interface IWalletTransaction extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  type: 'EARNED' | 'REDEEMED' | 'ADJUSTMENT';
  points: number;
  balanceAfter: number;
  category: 'EVENT' | 'ACHIEVEMENT' | 'VOLUNTEER' | 'ACADEMIC' | 'REWARD' | 'ADMIN_ADJUSTMENT';
  description: string;
  referenceId?: string;
  performedBy?: Types.ObjectId;
  createdAt: Date;
}

const walletTransactionSchema = new Schema<IWalletTransaction>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['EARNED', 'REDEEMED', 'ADJUSTMENT'], required: true },
    points: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    category: {
      type: String,
      enum: ['EVENT', 'ACHIEVEMENT', 'VOLUNTEER', 'ACADEMIC', 'REWARD', 'ADMIN_ADJUSTMENT'],
      required: true,
    },
    description: { type: String, required: true, maxlength: 300 },
    referenceId: { type: String },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const WalletTransaction = mongoose.model<IWalletTransaction>(
  'WalletTransaction',
  walletTransactionSchema
);

export interface IServiceQueue extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  serviceName: string;
  tokenNumber: string;
  purpose: string;
  status: 'WAITING' | 'CALLED' | 'SERVING' | 'COMPLETED' | 'CANCELLED';
  estimatedWaitMinutes: number;
  calledAt?: Date;
  completedAt?: Date;
  staffId?: Types.ObjectId;
  createdAt: Date;
}

const serviceQueueSchema = new Schema<IServiceQueue>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    serviceName: { type: String, required: true, trim: true, index: true },
    tokenNumber: { type: String, required: true },
    purpose: { type: String, default: 'General inquiry', maxlength: 300 },
    status: {
      type: String,
      enum: ['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'CANCELLED'],
      default: 'WAITING',
      index: true,
    },
    estimatedWaitMinutes: { type: Number, default: 10 },
    calledAt: { type: Date },
    completedAt: { type: Date },
    staffId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

serviceQueueSchema.index({ institutionId: 1, serviceName: 1, status: 1, createdAt: 1 });

export const ServiceQueue = mongoose.model<IServiceQueue>('ServiceQueue', serviceQueueSchema);

export interface IKnowledgeDocument extends Document {
  institutionId: Types.ObjectId;
  authorId: Types.ObjectId;
  title: string;
  content: string;
  category: 'POLICY' | 'REGULATION' | 'FAQ' | 'GUIDE' | 'FORM' | 'DEPARTMENT' | 'EXAM' | 'NOTICE';
  tags: string[];
  version: number;
  versionHistory: {
    version: number;
    summary: string;
    updatedBy: Types.ObjectId;
    updatedAt: Date;
  }[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  attachmentUrl?: string;
  accessRoles: string[];
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeDocSchema = new Schema<IKnowledgeDocument>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, maxlength: 10000 },
    category: {
      type: String,
      enum: ['POLICY', 'REGULATION', 'FAQ', 'GUIDE', 'FORM', 'DEPARTMENT', 'EXAM', 'NOTICE'],
      default: 'GUIDE',
      index: true,
    },
    tags: { type: [String], default: [] },
    version: { type: Number, default: 1 },
    versionHistory: [
      {
        version: Number,
        summary: String,
        updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], default: 'PUBLISHED' },
    attachmentUrl: { type: String },
    accessRoles: { type: [String], default: ['STUDENT', 'FACULTY', 'DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'] },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

knowledgeDocSchema.index({ title: 'text', content: 'text', tags: 'text' });

export const KnowledgeDocument = mongoose.model<IKnowledgeDocument>(
  'KnowledgeDocument',
  knowledgeDocSchema
);

export interface IFeedbackIdea extends Document {
  institutionId: Types.ObjectId;
  authorId: Types.ObjectId;
  title: string;
  description: string;
  category: 'ACADEMICS' | 'INFRASTRUCTURE' | 'TECHNOLOGY' | 'EVENTS' | 'SERVICES' | 'WELLBEING';
  votes: Types.ObjectId[];
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'PLANNED' | 'IN_PROGRESS' | 'IMPLEMENTED' | 'DECLINED';
  adminResponse?: string;
  comments: {
    userId: Types.ObjectId;
    content: string;
    createdAt: Date;
  }[];
  createdAt: Date;
}

const feedbackIdeaSchema = new Schema<IFeedbackIdea>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, maxlength: 2000 },
    category: {
      type: String,
      enum: ['ACADEMICS', 'INFRASTRUCTURE', 'TECHNOLOGY', 'EVENTS', 'SERVICES', 'WELLBEING'],
      default: 'SERVICES',
    },
    votes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    status: {
      type: String,
      enum: ['SUBMITTED', 'UNDER_REVIEW', 'PLANNED', 'IN_PROGRESS', 'IMPLEMENTED', 'DECLINED'],
      default: 'SUBMITTED',
    },
    adminResponse: { type: String, maxlength: 1000 },
    comments: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        content: { type: String, required: true, maxlength: 800 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const FeedbackIdea = mongoose.model<IFeedbackIdea>('FeedbackIdea', feedbackIdeaSchema);

export interface IEmergencyAlert extends Document {
  institutionId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  message: string;
  severity: 'INFO' | 'ADVISORY' | 'URGENT' | 'CRITICAL';
  instructions: string[];
  contacts: { label: string; phone: string; note?: string; isFictionalDemo?: boolean }[];
  verificationStatus: 'VERIFIED_INSTITUTIONAL' | 'DEMO_RECORD';
  isDemo: boolean;
  acknowledgedBy: Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
}

const emergencyAlertSchema = new Schema<IEmergencyAlert>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, maxlength: 2000 },
    severity: {
      type: String,
      enum: ['INFO', 'ADVISORY', 'URGENT', 'CRITICAL'],
      default: 'ADVISORY',
    },
    instructions: { type: [String], default: [] },
    contacts: [{ label: String, phone: String, note: String, isFictionalDemo: { type: Boolean, default: false } }],
    verificationStatus: {
      type: String,
      enum: ['VERIFIED_INSTITUTIONAL', 'DEMO_RECORD'],
      default: 'VERIFIED_INSTITUTIONAL',
    },
    isDemo: { type: Boolean, default: false },
    acknowledgedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const EmergencyAlert = mongoose.model<IEmergencyAlert>('EmergencyAlert', emergencyAlertSchema);

export interface IAuditLog extends Document {
  institutionId?: Types.ObjectId;
  actorId?: Types.ObjectId;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
