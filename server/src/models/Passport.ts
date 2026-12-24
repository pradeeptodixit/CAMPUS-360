import mongoose, { Document, Schema, Types } from 'mongoose';
import { SKILL_VERIFICATION_STATUSES, SkillVerificationStatus } from '../types/index.js';

export interface ISkill extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  category: 'TECHNICAL' | 'SOFT' | 'DOMAIN' | 'RESEARCH' | 'TOOLING';
  proficiency: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
  evidenceUrl?: string;
  evidenceNote?: string;
  verificationStatus: SkillVerificationStatus;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  reviewerNotes?: string;
  createdAt: Date;
}

const skillSchema = new Schema<ISkill>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: {
      type: String,
      enum: ['TECHNICAL', 'SOFT', 'DOMAIN', 'RESEARCH', 'TOOLING'],
      default: 'TECHNICAL',
    },
    proficiency: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'],
      default: 'INTERMEDIATE',
    },
    evidenceUrl: { type: String, maxlength: 500 },
    evidenceNote: { type: String, maxlength: 500 },
    verificationStatus: {
      type: String,
      enum: SKILL_VERIFICATION_STATUSES,
      default: 'SELF_REPORTED',
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    reviewerNotes: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

skillSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Skill = mongoose.model<ISkill>('Skill', skillSchema);

export interface IAchievement extends Document {
  institutionId: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  description: string;
  category: 'COMPETITION' | 'WORKSHOP' | 'CERTIFICATION' | 'RESEARCH' | 'PROJECT' | 'LEADERSHIP' | 'HACKATHON';
  achievedAt: Date;
  evidenceUrl?: string;
  verificationStatus: SkillVerificationStatus;
  verifiedBy?: Types.ObjectId;
  certificateCode?: string;
  isPublic: boolean;
  createdAt: Date;
}

const achievementSchema = new Schema<IAchievement>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 1000 },
    category: {
      type: String,
      enum: ['COMPETITION', 'WORKSHOP', 'CERTIFICATION', 'RESEARCH', 'PROJECT', 'LEADERSHIP', 'HACKATHON'],
      default: 'PROJECT',
    },
    achievedAt: { type: Date, default: Date.now },
    evidenceUrl: { type: String, maxlength: 500 },
    verificationStatus: {
      type: String,
      enum: SKILL_VERIFICATION_STATUSES,
      default: 'SELF_REPORTED',
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    certificateCode: { type: String },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Achievement = mongoose.model<IAchievement>('Achievement', achievementSchema);
