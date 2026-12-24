import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDepartment extends Document {
  institutionId: Types.ObjectId;
  name: string;
  code: string;
  description: string;
  building: string;
  headOfDepartment?: Types.ObjectId;
  contactEmail?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, uppercase: true, trim: true, maxlength: 16 },
    description: { type: String, default: '', maxlength: 500 },
    building: { type: String, default: 'Main Academic Block', maxlength: 100 },
    headOfDepartment: { type: Schema.Types.ObjectId, ref: 'User' },
    contactEmail: { type: String, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

departmentSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Department = mongoose.model<IDepartment>('Department', departmentSchema);
