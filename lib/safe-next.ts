/**
 * Validates a post-sign-in `next` path. Only same-origin absolute paths are
 * accepted, so a crafted ?next=https://evil.example can never become an open
 * redirect after login.
 */
export function safeNextPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\") &&
    !trimmed.includes("://")
  ) {
    return trimmed;
  }
  return fallback;
}
