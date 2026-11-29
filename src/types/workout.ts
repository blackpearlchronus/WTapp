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

export type TabId = 'dashboard' | 'jotter' | 'planner' | 'almanac' | 'donate';

export type DateRangeFilter = 'week' | 'month' | 'year' | 'all';

export type PlannerViewMode = 'daily' | 'weekly' | 'monthly';

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  MAX_EXERCISE_NAME_LENGTH: 120,
  MAX_NOTES_LENGTH: 1000,
  MAX_WEIGHT: 10000,
  MAX_SETS: 1000,
  MAX_REPS: 10000,
  MAX_DONATION_HEADLINE_LENGTH: 120,
  MAX_DONATION_MESSAGE_LENGTH: 500,
  MAX_GCASH_ACCOUNT_NAME_LENGTH: 120,
  MAX_GCASH_NUMBER_LENGTH: 40,
  MAX_GCASH_QR_LENGTH: 300000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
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
