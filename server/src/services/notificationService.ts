import { Types } from 'mongoose';
import { Notification, INotification } from '../models/index.js';
import { emitToInstitution, emitToUser } from './socketService.js';

interface NotifyInput {
  institutionId: string | Types.ObjectId;
  userId: string | Types.ObjectId;
  title: string;
  message: string;
  type: INotification['type'];
  link?: string;
  metadata?: Record<string, string>;
}

export const createNotification = async (input: NotifyInput) => {
  const doc = await Notification.create({
    institutionId: input.institutionId,
    userId: input.userId,
    title: input.title,
    message: input.message,
    type: input.type,
    link: input.link,
    metadata: input.metadata,
  });

  emitToUser(input.userId.toString(), 'notification:new', doc.toJSON());
  return doc;
};

export const broadcastInstitutionEvent = (institutionId: string, event: string, payload: unknown) => {
  emitToInstitution(institutionId, event, payload);
};
