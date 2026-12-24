import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProject extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  ownerId: Types.ObjectId;
  mentorId?: Types.ObjectId;
  mentorRequested: boolean;
  title: string;
  description: string;
  category: string;
  visibility: 'PUBLIC' | 'TEAM_ONLY';
  status: 'IDEA' | 'RECRUITING' | 'ACTIVE' | 'SUBMITTED' | 'COMPLETED';
  requiredSkills: string[];
  members: {
    userId: Types.ObjectId;
    role: 'LEAD' | 'CONTRIBUTOR' | 'DESIGNER' | 'RESEARCHER' | 'REVIEWER';
    joinedAt: Date;
  }[];
  pendingInvites: Types.ObjectId[];
  milestones: {
    _id?: Types.ObjectId;
    title: string;
    dueDate: Date;
    completed: boolean;
  }[];
  sharedResources: {
    title: string;
    url: string;
    addedBy: Types.ObjectId;
  }[];
  comments: {
    userId: Types.ObjectId;
    content: string;
    createdAt: Date;
  }[];
  progressPercent: number;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: 'User' },
    mentorRequested: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 2500 },
    category: { type: String, default: 'Software Engineering', maxlength: 80 },
    visibility: { type: String, enum: ['PUBLIC', 'TEAM_ONLY'], default: 'PUBLIC' },
    status: {
      type: String,
      enum: ['IDEA', 'RECRUITING', 'ACTIVE', 'SUBMITTED', 'COMPLETED'],
      default: 'RECRUITING',
      index: true,
    },
    requiredSkills: { type: [String], default: [] },
    members: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        role: {
          type: String,
          enum: ['LEAD', 'CONTRIBUTOR', 'DESIGNER', 'RESEARCHER', 'REVIEWER'],
          default: 'CONTRIBUTOR',
        },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    pendingInvites: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    milestones: [
      {
        title: { type: String, required: true, maxlength: 160 },
        dueDate: { type: Date, required: true },
        completed: { type: Boolean, default: false },
      },
    ],
    sharedResources: [
      {
        title: { type: String, required: true, maxlength: 140 },
        url: { type: String, required: true, maxlength: 500 },
        addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    comments: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        content: { type: String, required: true, maxlength: 1000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
  },
  { timestamps: true }
);

projectSchema.index({ title: 'text', description: 'text', requiredSkills: 'text', category: 'text' });

export const Project = mongoose.model<IProject>('Project', projectSchema);

export interface IProjectTask extends Document {
  institutionId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  description: string;
  assigneeId?: Types.ObjectId;
  status: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate?: Date;
  createdAt: Date;
}

const projectTaskSchema = new Schema<IProjectTask>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: '', maxlength: 1000 },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'], default: 'TODO' },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    dueDate: { type: Date },
  },
  { timestamps: true }
);

export const ProjectTask = mongoose.model<IProjectTask>('ProjectTask', projectTaskSchema);
