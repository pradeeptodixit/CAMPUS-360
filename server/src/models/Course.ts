import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICourse extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  code: string;
  title: string;
  description: string;
  semester: number;
  section: string;
  credits: number;
  facultyId: Types.ObjectId;
  academicYear: string;
  tags: string[];
  syllabusSummary: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const courseSchema = new Schema<ICourse>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 20 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 1500 },
    semester: { type: Number, required: true, min: 1, max: 12 },
    section: { type: String, default: 'A', maxlength: 8 },
    credits: { type: Number, required: true, min: 1, max: 8 },
    facultyId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    academicYear: { type: String, default: '2026-27' },
    tags: { type: [String], default: [] },
    syllabusSummary: { type: String, default: '', maxlength: 2000 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

courseSchema.index({ institutionId: 1, code: 1, section: 1, academicYear: 1 }, { unique: true });
courseSchema.index({ title: 'text', description: 'text', code: 'text', tags: 'text' });

export const Course = mongoose.model<ICourse>('Course', courseSchema);

export interface IEnrollment extends Document {
  institutionId: Types.ObjectId;
  courseId: Types.ObjectId;
  studentId: Types.ObjectId;
  enrolledAt: Date;
  status: 'ACTIVE' | 'COMPLETED' | 'DROPPED';
  attendanceRate: number;
  currentGrade?: string;
}

const enrollmentSchema = new Schema<IEnrollment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    enrolledAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['ACTIVE', 'COMPLETED', 'DROPPED'], default: 'ACTIVE' },
    attendanceRate: { type: Number, default: 100, min: 0, max: 100 },
    currentGrade: { type: String, maxlength: 6 },
  },
  { timestamps: true }
);

enrollmentSchema.index({ courseId: 1, studentId: 1 }, { unique: true });

export const Enrollment = mongoose.model<IEnrollment>('Enrollment', enrollmentSchema);
