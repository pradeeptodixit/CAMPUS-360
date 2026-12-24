import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDiscussion extends Document {
  institutionId: Types.ObjectId;
  authorId: Types.ObjectId;
  courseId?: Types.ObjectId;
  title: string;
  content: string;
  category: string;
  type: 'QUESTION' | 'DISCUSSION' | 'STUDY_GROUP' | 'RESOURCE_SHARE';
  tags: string[];
  upvotes: Types.ObjectId[];
  commentCount: number;
  isPinned: boolean;
  isReported: boolean;
  reportCount: number;
  moderationStatus: 'ACTIVE' | 'UNDER_REVIEW' | 'HIDDEN';
  createdAt: Date;
  updatedAt: Date;
}

const discussionSchema = new Schema<IDiscussion>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, maxlength: 4000 },
    category: { type: String, required: true, default: 'Programming', index: true },
    type: {
      type: String,
      enum: ['QUESTION', 'DISCUSSION', 'STUDY_GROUP', 'RESOURCE_SHARE'],
      default: 'DISCUSSION',
    },
    tags: { type: [String], default: [] },
    upvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    commentCount: { type: Number, default: 0 },
    isPinned: { type: Boolean, default: false },
    isReported: { type: Boolean, default: false },
    reportCount: { type: Number, default: 0 },
    moderationStatus: {
      type: String,
      enum: ['ACTIVE', 'UNDER_REVIEW', 'HIDDEN'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

discussionSchema.index({ title: 'text', content: 'text', tags: 'text', category: 'text' });

export const Discussion = mongoose.model<IDiscussion>('Discussion', discussionSchema);

export interface IDiscussionComment extends Document {
  institutionId: Types.ObjectId;
  discussionId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  upvotes: Types.ObjectId[];
  isAnswer: boolean;
  createdAt: Date;
}

const discussionCommentSchema = new Schema<IDiscussionComment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    discussionId: { type: Schema.Types.ObjectId, ref: 'Discussion', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, maxlength: 2000 },
    upvotes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isAnswer: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const DiscussionComment = mongoose.model<IDiscussionComment>(
  'DiscussionComment',
  discussionCommentSchema
);
