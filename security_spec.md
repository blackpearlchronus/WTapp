# WTapp Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **User Private Isolation**: Documents under `/users/{uid}/workouts/{workoutId}` and `/users/{uid}/plans/{planId}` can ONLY be read, listed, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == uid` and `resource.data.uid == request.auth.uid`.
2. **Identity Integrity**: Every workout and plan document MUST store `uid == request.auth.uid` on creation, and `uid` and `createdAt` are strictly immutable on updates.
3. **Strict Schema & Volumetric Bounds**: All strings enforce `.size()` bounds; dates enforce `^\\d{4}-\\d{2}-\\d{2}$`; units enforce `['LBS', 'KG']`; equipment enforces the 7 allowed categories; weights enforce finite non-negative ranges (`0..10000`); sets (`0..1000`) and reps (`0..10000`) enforce non-negative integer bounds.
4. **GCash Donation Config RBAC**: Any signed-in user may read `/appConfig/donations`, while ONLY the verified admin (`request.auth.token.email_verified == true && request.auth.token.email == 'johnmanzano1986@gmail.com'`) may write it, with QR image strings constrained by `isSafeQrImage`.
5. **PII Isolation**: `/users/{uid}` is strictly owner-only for `get`, `create`, and `update`, with `list` explicitly denied (`allow list: if false`) so user emails cannot be enumerated.
6. **Temporal Integrity**: `createdAt` and `updatedAt` MUST match `request.time` on creation, and `updatedAt == request.time` on updates.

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
