// Keep the requested sections and their export keys explicit. A null result
// is a valid empty section; HTTP failures and invalid JSON are not.
export const ACCOUNT_EXPORT_SECTIONS = {
  goals: "/api/goals",
  habits: "/api/habits",
  "mood-logs": "/api/mood-logs",
  dailyCheckins: "/api/daily-checkins",
  conversations: "/api/conversations",
  routines: "/api/routines",
  tasks: "/api/tasks",
  projects: "/api/projects",
  challenges: "/api/challenges",
  transformation: "/api/transformation",
  privateLifeOs: "/api/life-os/export",
  together: "/api/life-os/together/export",
  dwExecution: "/api/execution/export",
  dwKnowledge: "/api/knowledge/export",
  dwRecovery: "/api/recovery/export",
  transitions: "/api/transitions/export",
  customPlan: "/api/operating-cycle/journey",
  backgroundCheckins: "/api/operating-cycle/proactive",
} as const;

export async function collectAccountExport(request: typeof fetch) {
  const data: Record<string, unknown> = {};
  const availableSections: string[] = [];
  const unavailableSections: string[] = [];
  for (const [name, endpoint] of Object.entries(ACCOUNT_EXPORT_SECTIONS)) {
    try {
      const response = await request(endpoint, { credentials: "include" });
      if (!response.ok) throw new Error("Section unavailable");
      data[name] = await response.json();
      availableSections.push(name);
    } catch {
      unavailableSections.push(name);
    }
  }
  return {
    ...data,
    exportStatus: {
      complete: unavailableSections.length === 0,
      availableSections,
      unavailableSections,
    },
  };
}
