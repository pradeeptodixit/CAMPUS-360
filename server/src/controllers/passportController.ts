import { Request, Response } from 'express';
import { Achievement, Certificate, Project, Skill, User } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { createNotification } from '../services/notificationService.js';

export const getMyPassport = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const [user, skills, achievements, certificates, projects] = await Promise.all([
    User.findById(userId)
      .populate('departmentId', 'name code building')
      .populate('institutionId', 'name code'),
    Skill.find({ institutionId, userId }).sort({ createdAt: -1 }),
    Achievement.find({ institutionId, userId }).sort({ achievedAt: -1 }),
    Certificate.find({ institutionId, userId }).sort({ issuedAt: -1 }),
    Project.find({ institutionId, $or: [{ ownerId: userId }, { 'members.userId': userId }] }).select(
      'title category status progressPercent'
    ),
  ]);

  sendSuccess(res, { user, skills, achievements, certificates, projects }, 'Skill Passport retrieved');
});

export const addSkill = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const status = req.body.evidenceUrl || req.body.evidenceNote ? 'EVIDENCE_SUBMITTED' : 'SELF_REPORTED';
  const skill = await Skill.create({
    ...req.body,
    institutionId,
    userId,
    verificationStatus: status, // Users can NEVER self-mark as VERIFIED
  });
  sendSuccess(res, skill, 'Skill added to passport', 201);
});

export const deleteSkill = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await Skill.findOneAndDelete({
    _id: req.params.id,
    institutionId: req.user!.institutionId,
    userId: req.user!.userId,
  });
  if (!deleted) throw notFound('Skill not found');
  sendSuccess(res, null, 'Skill removed');
});

export const addAchievement = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const status = req.body.evidenceUrl ? 'EVIDENCE_SUBMITTED' : 'SELF_REPORTED';
  const ach = await Achievement.create({
    ...req.body,
    institutionId,
    userId,
    achievedAt: req.body.achievedAt ? new Date(req.body.achievedAt) : new Date(),
    verificationStatus: status,
  });
  sendSuccess(res, ach, 'Achievement recorded in passport', 201);
});

export const listPendingVerifications = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId } = req.user!;
  const [skills, achievements] = await Promise.all([
    Skill.find({ institutionId, verificationStatus: 'EVIDENCE_SUBMITTED' }).populate(
      'userId',
      'fullName institutionalId email'
    ),
    Achievement.find({ institutionId, verificationStatus: 'EVIDENCE_SUBMITTED' }).populate(
      'userId',
      'fullName institutionalId email'
    ),
  ]);
  sendSuccess(res, { skills, achievements });
});

export const verifySkill = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const skill = await Skill.findOne({ _id: req.params.id, institutionId });
  if (!skill) throw notFound('Skill record not found');

  skill.verificationStatus = req.body.verificationStatus;
  skill.reviewerNotes = req.body.reviewerNotes;
  skill.verifiedBy = userId as unknown as typeof skill.verifiedBy;
  skill.verifiedAt = new Date();
  await skill.save();

  await createNotification({
    institutionId,
    userId: skill.userId,
    title: `Skill Verification: ${skill.name}`,
    message: `Status updated to ${skill.verificationStatus}.`,
    type: 'SYSTEM',
    link: '/app/passport',
  });

  sendSuccess(res, skill, 'Skill verification status updated');
});

export const verifyAchievement = asyncHandler(async (req: Request, res: Response) => {
  const { institutionId, userId } = req.user!;
  const ach = await Achievement.findOne({ _id: req.params.id, institutionId });
  if (!ach) throw notFound('Achievement record not found');

  ach.verificationStatus = req.body.verificationStatus;
  ach.verifiedBy = userId as unknown as typeof ach.verifiedBy;
  await ach.save();

  sendSuccess(res, ach, 'Achievement verification updated');
});

export const getPublicProfile = asyncHandler(async (req: Request, res: Response) => {
  const instId = String(req.params.institutionalId).trim();
  const user = await User.findOne({ institutionalId: instId, isActive: true })
    .populate('departmentId', 'name code')
    .populate('institutionId', 'name code');
  if (!user) throw notFound('Public profile not found');
  if (!user.privacySettings.profilePublic) {
    throw forbidden('This user has set their Campus Profile to private');
  }

  const [skills, achievements, certificates] = await Promise.all([
    user.privacySettings.showSkillsPublic
      ? Skill.find({ userId: user._id }).select('name category proficiency verificationStatus')
      : [],
    user.privacySettings.showAchievementsPublic
      ? Achievement.find({ userId: user._id, isPublic: true }).select(
          'title description category achievedAt verificationStatus certificateCode'
        )
      : [],
    Certificate.find({ userId: user._id, isPubliclyVerifiable: true }).select(
      'verificationCode title category issuedAt'
    ),
  ]);

  sendSuccess(res, {
    profile: {
      fullName: user.fullName,
      institutionalId: user.institutionalId,
      role: user.role,
      headline: user.headline,
      bio: user.bio,
      department: user.departmentId,
      institution: user.institutionId,
      ...(user.privacySettings.showEmailPublic ? { email: user.email } : {}),
    },
    skills,
    achievements,
    certificates,
  });
});
