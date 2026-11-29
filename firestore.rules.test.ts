/**
 * Security Rule Verification Matrix for WTapp (Dirty Dozen Attack Payloads)
 * Maps each attack vector to the exact Firestore rule guard that rejects it with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcingGuard: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Workout Read',
    targetPath: '/users/userA/workouts/w1',
    operation: 'get',
    auth: null,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isOwner(uid) -> isVerifiedUser() -> request.auth != null',
  },
  {
    id: 2,
    name: 'Cross-User Workout List',
    targetPath: '/users/userA/workouts',
    operation: 'list',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isOwner(uid) && existing().uid == request.auth.uid',
  },
  {
    id: 3,
    name: 'Cross-User Spoofed UID Create',
    targetPath: '/users/userB/workouts/w1',
    operation: 'create',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    payload: { uid: 'userA', date: '2026-11-28', exerciseName: 'Squat', weight: 225, sets: 3, reps: 5, unit: 'LBS', equipment: 'Barbell', notes: '' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidWorkoutBase -> data.uid == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Workout',
    targetPath: '/users/userA/workouts/w2',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userA', date: '2026-11-28', exerciseName: 'Bench', weight: 185, sets: 3, reps: 8, unit: 'LBS', equipment: 'Barbell', notes: '', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'data.keys().hasOnly([...])',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    targetPath: '/users/userA/workouts/w3',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userA', date: '2026-11-28', exerciseName: 'Bench', weight: 185, sets: 3, reps: 8, unit: 'LBS', equipment: 'Barbell', notes: '', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'data.createdAt == request.time && data.updatedAt == request.time',
  },
  {
    id: 6,
    name: 'Immutable Field Tampering on Update',
    targetPath: '/users/userA/workouts/w1',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userB', createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidWorkoutUpdate && affectedKeys().hasOnly([...])',
  },
  {
    id: 7,
    name: 'Invalid Equipment Enum Value',
    targetPath: '/users/userA/workouts/w4',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userA', date: '2026-11-28', exerciseName: 'Lift', weight: 100, sets: 3, reps: 10, unit: 'LBS', equipment: 'Spaceship', notes: '' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidEquipment(data.equipment)',
  },
  {
    id: 8,
    name: 'Oversized Document ID Poisoning',
    targetPath: `/users/userA/workouts/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isValidId(workoutId) -> id.size() <= 128',
  },
  {
    id: 9,
    name: 'Non-Admin GCash Config Update',
    targetPath: '/appConfig/donations',
    operation: 'update',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    payload: { headline: 'Hijacked', gcashNumber: '09999999999' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isAdmin()',
  },
  {
    id: 10,
    name: 'Email Spoofing with Unverified Email on GCash Config',
    targetPath: '/appConfig/donations',
    operation: 'update',
    auth: { uid: 'attacker', email: 'johnmanzano1986@gmail.com', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isAdmin() -> isVerifiedUser() -> request.auth.token.email_verified == true',
  },
  {
    id: 11,
    name: 'Unsafe GCash QR Image Scheme',
    targetPath: '/appConfig/donations',
    operation: 'update',
    auth: { uid: 'admin', email: 'johnmanzano1986@gmail.com', email_verified: true },
    payload: { gcashQrImage: 'javascript:alert(1)' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'isSafeQrImage(data.gcashQrImage)',
  },
  {
    id: 12,
    name: 'User Profile Enumeration',
    targetPath: '/users',
    operation: 'list',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGuard: 'match /users/{uid} -> allow list: if false;',
  },
];
