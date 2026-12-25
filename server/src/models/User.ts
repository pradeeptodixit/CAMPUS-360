import mongoose, { Document, Schema, Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { USER_ROLES, UserRole } from '../types/index.js';

export interface IUser extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  fullName: string;
  email: string;
  passwordHash: string;
  institutionalId: string;
  role: UserRole;
  avatarUrl?: string;
  bio: string;
  semester?: number;
  yearOfStudy?: number;
  section?: string;
  designation?: string;
  interests: string[];
  headline: string;
  walletBalance: number;
  isEmailVerified: boolean;
  isDemoAccount: boolean;
  isActive: boolean;
  deactivationRequested: boolean;
  privacySettings: {
    profilePublic: boolean;
    showAchievementsPublic: boolean;
    showSkillsPublic: boolean;
    showEmailPublic: boolean;
    allowResourceHistoryRecommendations: boolean;
    emailNotifications: boolean;
    realtimeNotifications: boolean;
  };
  accessibilityPreferences: {
    language: 'en' | 'hi';
    highContrast: boolean;
    fontScale: number;
    reducedMotion: boolean;
  };
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true, select: false },
    institutionalId: { type: String, required: true, trim: true, maxlength: 40 },
    role: { type: String, enum: USER_ROLES, default: 'STUDENT', index: true },
    avatarUrl: { type: String },
    bio: { type: String, default: '', maxlength: 600 },
    semester: { type: Number, min: 1, max: 12 },
    yearOfStudy: { type: Number, min: 1, max: 6 },
    section: { type: String, default: 'A', maxlength: 8 },
    designation: { type: String, maxlength: 100 },
    interests: { type: [String], default: [] },
    headline: { type: String, default: '', maxlength: 160 },
    walletBalance: { type: Number, default: 0, min: 0 },
    isEmailVerified: { type: Boolean, default: true },
    isDemoAccount: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    deactivationRequested: { type: Boolean, default: false },
    privacySettings: {
      profilePublic: { type: Boolean, default: true },
      showAchievementsPublic: { type: Boolean, default: true },
      showSkillsPublic: { type: Boolean, default: true },
      showEmailPublic: { type: Boolean, default: false },
      allowResourceHistoryRecommendations: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: true },
      realtimeNotifications: { type: Boolean, default: true },
    },
    accessibilityPreferences: {
      language: { type: String, enum: ['en', 'hi'], default: 'en' },
      highContrast: { type: Boolean, default: false },
      fontScale: { type: Number, default: 1, min: 0.9, max: 1.3 },
      reducedMotion: { type: Boolean, default: false },
    },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

userSchema.index({ institutionId: 1, institutionalId: 1 }, { unique: true });
userSchema.index({ institutionId: 1, role: 1, departmentId: 1 });
userSchema.index({ fullName: 'text', email: 'text', institutionalId: 'text', interests: 'text' });

userSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

export const User = mongoose.model<IUser>('User', userSchema);
