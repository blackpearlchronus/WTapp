/**
 * Admin access configuration for WTapp.
 * Strictly restricted to the owner account (also enforced in Firestore Security Rules).
 * No other email address can configure the GCash donation QR portal.
 */
export const ADMIN_EMAIL = 'johnmanzano1986@gmail.com' as const;

export const ADMIN_EMAILS: readonly string[] = [ADMIN_EMAIL];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function isAdminUser(
  user?: { email?: string | null; emailVerified?: boolean } | null
): boolean {
  if (!user || !user.emailVerified) return false;
  return isAdminEmail(user.email);
}
