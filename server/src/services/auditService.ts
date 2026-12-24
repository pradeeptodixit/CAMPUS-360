import { Types } from 'mongoose';
import { AuditLog } from '../models/index.js';

interface AuditInput {
  institutionId?: string | Types.ObjectId;
  actorId?: string | Types.ObjectId;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

export const recordAudit = async (input: AuditInput): Promise<void> => {
  try {
    await AuditLog.create({
      institutionId: input.institutionId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      details: input.details,
      ipAddress: input.ipAddress,
    });
  } catch (err) {
    console.error('[AUDIT] Failed to record audit entry:', (err as Error).message);
  }
};
