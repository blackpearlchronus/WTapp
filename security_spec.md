# WTapp Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **User Private Isolation**: Documents under `/users/{uid}/workouts/{workoutId}`, `/users/{uid}/plans/{planId}`, `/users/{uid}/personalRecords/{recordId}`, `/users/{uid}/fastingSessions/{sessionId}`, and `/users/{uid}/settings/fasting` can ONLY be read, listed (where allowed), created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == uid` and `resource.data.uid == request.auth.uid`.
2. **Identity Integrity**: Every workout, plan, personal record, fasting session, and settings document MUST store `uid == request.auth.uid` on creation, and `uid` and `createdAt` are strictly immutable on updates.
3. **Strict Schema & Volumetric Bounds**: All strings enforce `.size()` bounds; dates enforce `^\\d{4}-\\d{2}-\\d{2}$`; 24h times enforce `^([01]\\d|2[0-3]):[0-5]\\d$`; units enforce `['LBS', 'KG']`; height units enforce `['CM', 'FT_IN']`; BMI standards enforce `['WHO', 'ASIAN']`; fasting methods enforce `['12:12', '14:10', '16:8', '18:6', '20:4']`; weights, heights, ages, sets, reps, and epoch timestamps enforce strict numeric bounds.
4. **GCash Donation Config RBAC**: Any signed-in user may read `/appConfig/donations`, while ONLY the verified email `johnmanzano1986@gmail.com` (`request.auth.token.email_verified == true && request.auth.token.email.lower() == 'johnmanzano1986@gmail.com'`) may write it, with no `admins/{uid}` fallback and QR image strings constrained by `isSafeQrImage`.
5. **PII Isolation**: `/users/{uid}` is strictly owner-only for `get`, `create`, and `update`, with `list` explicitly denied (`allow list: if false`) so user emails cannot be enumerated.
6. **Temporal Integrity & Terminal State Locking**: `createdAt` and `updatedAt` MUST match `request.time` on creation, and `updatedAt == request.time` on updates. Fasting sessions can only transition from `active` to `completed` or `stopped`; once terminal, updates are denied.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Workout Read**: Anonymous/signed-out read on `/users/userA/workouts/w1`.
2. **Cross-User Workout Read/List**: User B (`uid: userB`) attempting `get` or `list` on `/users/userA/workouts`.
3. **Cross-User Workout Spoofed Create**: User B creating `/users/userB/workouts/w1` with `uid: "userA"` in payload.
4. **Shadow Field Injection on Workout**: User A creating a workout with an extra ghost key `isAdmin: true`.
5. **Client Timestamp Forgery**: User A creating a workout with a forged `createdAt` instead of `request.time`.
6. **Immutable Field Tampering**: User A updating `createdAt` or `uid` on an existing workout.
7. **Invalid Equipment Enum**: User A creating a workout with `equipment: "Spaceship"`.
8. **Resource Poisoning / Oversized ID**: User A writing to `/users/userA/workouts/<200-char-id>` or `notes` > 1000 chars.
9. **Non-Admin GCash Config Write**: Standard signed-in user attempting `create` or `update` on `/appConfig/donations`.
10. **Email Spoofing Attack on GCash Config**: Unverified token (`email_verified: false`) with admin email attempting to write `/appConfig/donations`.
11. **Unsafe GCash QR Payload**: Admin or user injecting `javascript:alert(1)` or `data:text/html` into `gcashQrImage`.
12. **User Directory Enumeration**: Any user attempting `list` on `/users`.
