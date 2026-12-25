export type WeightUnit = 'LBS' | 'KG';

export type EquipmentCategory =
  | 'Barbell'
  | 'Dumbbell'
  | 'Machine'
  | 'Cable'
  | 'Bodyweight'
  | 'Kettlebell'
  | 'Other';

export const EQUIPMENT_CATEGORIES: EquipmentCategory[] = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Kettlebell',
  'Other',
];

export type BodyPart =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Legs'
  | 'Core'
  | 'Glutes'
  | 'Cardio';

export const BODY_PARTS: BodyPart[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Legs',
  'Core',
  'Glutes',
  'Cardio',
];

export type TabId =
  | 'dashboard'
  | 'jotter'
  | 'planner'
  | 'almanac'
  | 'donate'
  | 'personal-record'
  | 'fasting';

export type DateRangeFilter = 'week' | 'month' | 'year' | 'all';

export type PlannerViewMode = 'daily' | 'weekly' | 'monthly';

export type HeightUnit = 'CM' | 'FT_IN';

export type BmiCutoffStandard = 'WHO' | 'ASIAN';

export type FastingMethodId = '12:12' | '14:10' | '16:8' | '18:6' | '20:4';

export interface FastingMethodInfo {
  id: FastingMethodId;
  fastingHours: number;
  eatingHours: number;
  label: string;
  description: string;
}

export const FASTING_METHODS: FastingMethodInfo[] = [
  {
    id: '12:12',
    fastingHours: 12,
    eatingHours: 12,
    label: '12:12',
    description: '12 hours fasting, 12 hours eating. A gentle overnight fast—easiest starting point for beginners.',
  },
  {
    id: '14:10',
    fastingHours: 14,
    eatingHours: 10,
    label: '14:10',
    description: '14 hours fasting, 10 hours eating. A slightly longer overnight fast that fits most daily routines.',
  },
  {
    id: '16:8',
    fastingHours: 16,
    eatingHours: 8,
    label: '16:8',
    description: '16 hours fasting, 8 hours eating. The most popular schedule—eat lunch and dinner within 8 hours.',
  },
  {
    id: '18:6',
    fastingHours: 18,
    eatingHours: 6,
    label: '18:6',
    description: '18 hours fasting, 6 hours eating. An intermediate rhythm with a tighter afternoon-to-evening eating window.',
  },
  {
    id: '20:4',
    fastingHours: 20,
    eatingHours: 4,
    label: '20:4',
    description: '20 hours fasting, 4 hours eating. An advanced schedule where all meals fall inside a 4-hour window.',
  },
];

export type FastingSessionStatus = 'active' | 'completed' | 'stopped';

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  MAX_EXERCISE_NAME_LENGTH: 120,
  MAX_NOTES_LENGTH: 1000,
  MAX_WEIGHT: 10000,
  MAX_SETS: 1000,
  MAX_REPS: 10000,
  MAX_BODY_WEIGHT_KG: 1000,
  MIN_HEIGHT_CM: 50,
  MAX_HEIGHT_CM: 300,
  MIN_AGE: 1,
  MAX_AGE: 120,
  MAX_EPOCH_MS: 4102444800000, // Year 2100
  MAX_DONATION_HEADLINE_LENGTH: 120,
  MAX_DONATION_MESSAGE_LENGTH: 500,
  MAX_GCASH_ACCOUNT_NAME_LENGTH: 120,
  MAX_GCASH_NUMBER_LENGTH: 40,
  MAX_GCASH_QR_LENGTH: 300000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_24H_PATTERN: /^([01]\d|2[0-3]):[0-5]\d$/,
} as const;

export interface WorkoutEntry {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  exerciseName: string;
  weight: number;
  sets?: number;
  reps?: number;
  unit: WeightUnit;
  equipment: EquipmentCategory;
  notes: string;
  sourcePlanId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlannedWorkout {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  exerciseName: string;
  weight: number;
  sets?: number;
  reps?: number;
  unit: WeightUnit;
  equipment: EquipmentCategory;
  notes: string;
  done: boolean;
  copiedToJotter: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PersonalRecordEntry {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  weightUnit: WeightUnit;
  displayWeight: number;
  heightCm: number;
  heightUnit: HeightUnit;
  age: number;
  cutoffStandard: BmiCutoffStandard;
  bmi: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FastingSession {
  id: string;
  uid: string;
  method: FastingMethodId;
  fastingHours: number;
  eatingHours: number;
  startTimeMs: number;
  plannedEndTimeMs: number;
  endTimeMs: number; // 0 while active
  status: FastingSessionStatus;
  completedFull: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FastingSettings {
  uid: string;
  method: FastingMethodId;
  fastStartTime: string; // HH:MM (24-hour), default '20:00'
  age: number; // 0 means unset
  updatedAt?: unknown;
}

export interface DonationConfig {
  headline: string;
  message: string;
  gcashAccountName: string;
  gcashNumber: string;
  gcashQrImage: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ExerciseItem {
  id: string;
  name: string;
  bodyPart: BodyPart;
  targetMuscles: string[];
  equipment: EquipmentCategory;
  image: string;
  instructions: string[];
}

export interface WorkoutFormDraft {
  date?: string;
  exerciseName: string;
  weight?: number;
  sets?: number;
  reps?: number;
  unit?: WeightUnit;
  equipment: EquipmentCategory;
  notes?: string;
}
