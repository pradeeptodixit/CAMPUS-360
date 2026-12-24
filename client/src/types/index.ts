export type UserRole = 'STUDENT' | 'FACULTY' | 'DEPARTMENT_ADMIN' | 'ADMIN' | 'SUPER_ADMIN';

export interface InstitutionSummary {
  _id: string;
  name: string;
  code: string;
  tagline?: string;
  location?: {
    city: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
  };
  eventCategories?: string[];
  campusServices?: string[];
}

export interface DepartmentSummary {
  _id: string;
  name: string;
  code: string;
  building?: string;
  description?: string;
}

export interface UserProfile {
  _id: string;
  fullName: string;
  email: string;
  institutionalId: string;
  role: UserRole;
  institutionId: InstitutionSummary | string;
  departmentId?: DepartmentSummary | string;
  bio: string;
  headline: string;
  semester?: number;
  yearOfStudy?: number;
  section?: string;
  designation?: string;
  interests: string[];
  walletBalance: number;
  isActive: boolean;
  privacySettings: {
    profilePublic: boolean;
    showAchievementsPublic: boolean;
    showSkillsPublic: boolean;
    showEmailPublic: boolean;
    allowResourceHistoryRecommendations: boolean;
    emailNotifications: boolean;
    realtimeNotifications: boolean;
  };
  accessibilityPreferences: {
    language: 'en' | 'hi';
    highContrast: boolean;
    fontScale: number;
    reducedMotion: boolean;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}
