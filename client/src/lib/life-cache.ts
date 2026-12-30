/** Invalidate derived Life OS views when an authoritative source has changed.
 * Routes still own their original mutations and validations; this only refreshes
 * saved projections. Never run writes or invalidate on GET/read-only POST. */
export function lifeProjectionKeys(method: string, url: string): string[] {
  if (!["POST","PUT","PATCH","DELETE"].includes(method.toUpperCase())) return [];
  const path = url.split("?")[0];
  const match = (base: string) => path === base || path.startsWith(base + "/");
  const excluded = ["/api/knowledge/search","/api/operating-cycle/adjust-day","/api/operating-cycle/preview","/api/life-os/preview","/api/life-system/import/parse","/api/life-system/extract","/api/routines/generate-steps"];
  if (excluded.includes(path)) return [];
  const planning = ["/api/goals","/api/habits","/api/projects","/api/plans","/api/tasks","/api/calendar","/api/calendar-events","/api/schedule","/api/schedule-blocks","/api/routines","/api/life-system","/api/onboarding","/api/operating-cycle/actions"].some(match);
  const externalSchedule = match("/api/life-os/calendar") || path === "/api/life-os/import";
  const support = match("/api/recovery/support");
  const transition = match("/api/transitions");
  const execution = match("/api/execution");
  const journey = match("/api/transformation") || match("/api/journey") || ["/api/life-os/outcome","/api/life-os/import"].includes(path);
  const results = new Set<string>();
  if (path === "/api/life-os/together/calendar-outcome") {
    results.add("/api/operating-cycle");
    results.add("/api/transitions");
    results.add("/api/life-os/together/calendar-outcomes");
  }
  if (path === "/api/transitions/action") {
    results.add("/api/operating-cycle");
    results.add("/api/transitions");
    results.add("/api/today");
  }
  if (planning || externalSchedule || execution) {
    results.add("/api/operating-cycle");
    results.add("/api/transitions");
    results.add("/api/today");
  }
  if (transition || journey || planning || externalSchedule || execution || support || match("/api/knowledge")) {
    results.add("/api/recovery");
  }
  if (support) results.add("/api/transitions");
  if (journey) results.add("/api/transformation");
  if (execution || match("/api/operating-cycle/actions")) results.add("/api/execution");
  return [...results];
}
