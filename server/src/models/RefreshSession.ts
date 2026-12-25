import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRefreshSession extends Document {
  userId: Types.ObjectId;
  institutionId: Types.ObjectId;
  jti: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: 'LOGOUT' | 'ROTATED' | 'REUSE_DETECTED' | 'ADMIN_REVOKED';
  replacedByJti?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

const refreshSessionSchema = new Schema<IRefreshSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    jti: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokedReason: {
      type: String,
      enum: ['LOGOUT', 'ROTATED', 'REUSE_DETECTED', 'ADMIN_REVOKED'],
    },
    replacedByJti: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  { timestamps: true }
);

// MongoDB TTL index automatically purges expired refresh sessions
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession = mongoose.model<IRefreshSession>('RefreshSession', refreshSessionSchema);
