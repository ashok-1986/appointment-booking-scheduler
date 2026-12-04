// Who may use this app. Only the people listed in ALLOWED_USER_EMAILS
// (comma separated) can sign up or see any data.
//
// If the list is empty, nobody is allowed. This is on purpose: a missing
// setting must never open the dashboard to the whole internet.

export function getAllowedEmails(raw = process.env.ALLOWED_USER_EMAILS): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(
  email: string | null | undefined,
  raw = process.env.ALLOWED_USER_EMAILS
): boolean {
  if (!email) return false;
  return getAllowedEmails(raw).includes(email.trim().toLowerCase());
}
