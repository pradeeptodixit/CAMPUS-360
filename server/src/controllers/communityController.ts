import { Request, Response } from 'express';
import { Discussion, DiscussionComment } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { notFound } from '../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/sanitize.js';

export const listDiscussions = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, role } = req.user!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 15);
  const filter: Record<string, unknown> = { institutionId };

  if (!['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(role)) {
    filter.moderationStatus = { $ne: 'HIDDEN' };
  }
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.type) filter.type = String(req.query.type);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ title: rx }, { content: rx }, { tags: rx }];
  }

  const [items, total] = await Promise.all([
    Discussion.find(filter)
      .populate('authorId', 'fullName role institutionalId')
      .populate('courseId', 'code title')
      .sort({ isPinned: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Discussion.countDocuments(filter),
  ]);

  sendSuccess(res, items, 'Discussions retrieved', 200, buildPaginationMeta(total, page, limit));
});

export const getDiscussionDetail = asyncHandler(async (req: Request, res: Response) => {
  const discussion = await Discussion.findOne({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
  }).populate('authorId', 'fullName role institutionalId');
  if (!discussion) throw notFound('Discussion not found');

  const comments = await DiscussionComment.find({ discussionId: discussion._id })
    .populate('authorId', 'fullName role institutionalId')
    .sort({ isAnswer: -1, createdAt: 1 });

  sendSuccess(res, { discussion, comments });
});

export const createDiscussion = asyncHandler(async (req: Request, res: Response) => {
  const discussion = await Discussion.create({
    ...req.body,
    institutionId: req.user!.institutionId,
    authorId: req.user!.userId,
  });
  sendSuccess(res, discussion, 'Discussion published', 201);
});

export const toggleDiscussionUpvote = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const discussion = await Discussion.findOne({ _id: req.params.id, institutionId });
  if (!discussion) throw notFound('Discussion not found');

  const idx = discussion.upvotes.findIndex((id) => id.toString() === userId);
  if (idx >= 0) {
    discussion.upvotes.splice(idx, 1);
  } else {
    discussion.upvotes.push(userId as unknown as typeof discussion.upvotes[0]);
  }
  await discussion.save();
  sendSuccess(res, { upvotes: discussion.upvotes.length, upvoted: idx < 0 });
});

export const addDiscussionComment = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const discussion = await Discussion.findOne({ _id: req.params.id, institutionId });
  if (!discussion) throw notFound('Discussion not found');

  const comment = await DiscussionComment.create({
    institutionId,
    discussionId: discussion._id,
    authorId: userId,
    content: req.body.content,
    isAnswer: Boolean(req.body.isAnswer && ['FACULTY', 'ADMIN', 'SUPER_ADMIN'].includes(req.user!.role)),
  });
  discussion.commentCount += 1;
  await discussion.save();
  const populated = await DiscussionComment.findById(comment._id).populate('authorId', 'fullName role');
  sendSuccess(res, populated, 'Reply posted', 201);
});

export const reportDiscussion = asyncHandler(async (req: Request, res: Response) => {
  const discussion = await Discussion.findOne({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
  });
  if (!discussion) throw notFound('Discussion not found');
  discussion.isReported = true;
  discussion.reportCount += 1;
  if (discussion.reportCount >= 3) discussion.moderationStatus = 'UNDER_REVIEW';
  await discussion.save();
  sendSuccess(res, { reported: true }, 'Content reported for moderation review');
});

export const moderateDiscussion = asyncHandler(async (req: Request, res: Response) => {
  const discussion = await Discussion.findOne({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
  });
  if (!discussion) throw notFound('Discussion not found');
  discussion.moderationStatus = req.body.moderationStatus;
  if (req.body.isPinned !== undefined) discussion.isPinned = req.body.isPinned;
  await discussion.save();
  sendSuccess(res, discussion, 'Moderation status updated');
});
