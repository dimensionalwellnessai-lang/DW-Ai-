// Check-in records use UTC date keys. Require a genuine opportunity to reflect:
// a fresh account (including a timezone-offset timestamp) cannot have missed
// yesterday. Unknown, invalid, or future account timestamps fail closed.
export function hasMissedPreviousCheckIn(firstDay: Date | string | null | undefined, now: Date, previousRecorded: boolean): boolean {
  if (!firstDay || previousRecorded) return false;
  const first = new Date(firstDay);
  const firstMs = first.getTime(), nowMs = now.getTime();
  if (!Number.isFinite(firstMs) || !Number.isFinite(nowMs) || nowMs-firstMs < 86_400_000) return false;
  const yesterday = new Date(nowMs-86_400_000).toISOString().slice(0,10);
  return first.toISOString().slice(0,10)<=yesterday;
}
