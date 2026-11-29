/**
 * Admin access configuration for WTapp.
 * Only accounts listed here (and verified in Firestore Security Rules)
 * can configure the GCash donation QR portal.
 */
const envAdmin =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMIN_EMAIL
    ? String(import.meta.env.VITE_ADMIN_EMAIL).trim().toLowerCase()
    : '';

export const ADMIN_EMAILS: string[] = Array.from(
  new Set(
    ['johnmanzano1986@gmail.com', envAdmin].filter((email) => email.length > 0)
  )
);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
