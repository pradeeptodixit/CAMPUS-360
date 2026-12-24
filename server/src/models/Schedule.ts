import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRoom extends Document {
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  name: string;
  code: string;
  building: string;
  floor: number;
  type: 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'SEMINAR' | 'LIBRARY' | 'OFFICE' | 'SERVICE_DESK';
  capacity: number;
  facilities: string[];
  latitude: number;
  longitude: number;
  isAvailable: boolean;
  createdAt: Date;
}

const roomSchema = new Schema<IRoom>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 24 },
    building: { type: String, required: true, trim: true, maxlength: 120 },
    floor: { type: Number, default: 1 },
    type: {
      type: String,
      enum: ['CLASSROOM', 'LAB', 'AUDITORIUM', 'SEMINAR', 'LIBRARY', 'OFFICE', 'SERVICE_DESK'],
      default: 'CLASSROOM',
    },
    capacity: { type: Number, required: true, min: 1 },
    facilities: { type: [String], default: [] },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

roomSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Room = mongoose.model<IRoom>('Room', roomSchema);

export interface ISchedule extends Document {
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  courseId?: Types.ObjectId;
  facultyId: Types.ObjectId;
  roomId: Types.ObjectId;
  title: string;
  sessionType: 'LECTURE' | 'LAB' | 'TUTORIAL' | 'EXAM' | 'EVENT';
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startMinutes: number; // minutes from midnight (e.g. 540 = 09:00)
  endMinutes: number;
  semester: number;
  section: string;
  date?: Date; // optional specific date for exams/events
  createdAt: Date;
}

const scheduleSchema = new Schema<ISchedule>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course' },
    facultyId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roomId: { type: Schema.Types.ObjectId, ref: 'Room', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    sessionType: {
      type: String,
      enum: ['LECTURE', 'LAB', 'TUTORIAL', 'EXAM', 'EVENT'],
      default: 'LECTURE',
    },
    dayOfWeek: { type: Number, required: true, min: 0, max: 6, index: true },
    startMinutes: { type: Number, required: true, min: 0, max: 1439 },
    endMinutes: { type: Number, required: true, min: 1, max: 1440 },
    semester: { type: Number, default: 1, min: 1, max: 12 },
    section: { type: String, default: 'A', maxlength: 8 },
    date: { type: Date },
  },
  { timestamps: true }
);

scheduleSchema.index({ institutionId: 1, dayOfWeek: 1, roomId: 1 });
scheduleSchema.index({ institutionId: 1, dayOfWeek: 1, facultyId: 1 });

export const Schedule = mongoose.model<ISchedule>('Schedule', scheduleSchema);
