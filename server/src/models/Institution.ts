import mongoose, { Document, Schema } from 'mongoose';

export interface IInstitution extends Document {
  name: string;
  code: string;
  tagline: string;
  logoUrl?: string;
  location: {
    city: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
  };
  eventCategories: string[];
  supportedLanguages: string[];
  campusServices: string[];
  policies: {
    maxFileUploadMb: number;
    minCohortSizeForAnalytics: number;
    allowPublicProfiles: boolean;
    ticketSlaHours: {
      LOW: number;
      MEDIUM: number;
      HIGH: number;
      CRITICAL: number;
    };
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const institutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    tagline: { type: String, default: 'One Campus. One Intelligence. One Connected Future.', maxlength: 200 },
    logoUrl: { type: String },
    location: {
      city: { type: String, default: 'Bengaluru' },
      state: { type: String, default: 'Karnataka' },
      country: { type: String, default: 'India' },
      latitude: { type: Number, default: 12.9716 },
      longitude: { type: Number, default: 77.5946 },
    },
    eventCategories: {
      type: [String],
      default: ['Technical', 'Workshop', 'Hackathon', 'Cultural', 'Research', 'Sports', 'Career', 'Seminar'],
    },
    supportedLanguages: {
      type: [String],
      default: ['en', 'hi'],
    },
    campusServices: {
      type: [String],
      default: ['Library Assistance', 'Academic Office', 'IT Support', 'Lab Assistance', 'Facility Desk', 'Student Welfare'],
    },
    policies: {
      maxFileUploadMb: { type: Number, default: 5 },
      minCohortSizeForAnalytics: { type: Number, default: 3 },
      allowPublicProfiles: { type: Boolean, default: true },
      ticketSlaHours: {
        LOW: { type: Number, default: 72 },
        MEDIUM: { type: Number, default: 48 },
        HIGH: { type: Number, default: 24 },
        CRITICAL: { type: Number, default: 6 },
      },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Institution = mongoose.model<IInstitution>('Institution', institutionSchema);
