import { isLearningChoices, learningPreferenceSyncPath, type LearningPreferenceSync } from "@shared/learning-preferences";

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

class AccountChanged extends Error {}
export async function collectAccountExport(request: typeof fetch, expectedOwner?: string) {
  const data: Record<string, unknown> = {};
  const availableSections: string[] = [];
  const unavailableSections: string[] = [];
  const sections: [string, string][] = Object.entries(ACCOUNT_EXPORT_SECTIONS);
  if (expectedOwner) sections.push(["learningPreferences", learningPreferenceSyncPath + "?" + new URLSearchParams({ expectedOwner })]);
  for (const [name, endpoint] of sections) {
    try {
      const response = await request(endpoint, { credentials:"include",cache:"no-store",
        ...(expectedOwner?{headers:{"X-DWAI-Owner":expectedOwner}}:{}) });
      if(expectedOwner&&(response.status===401||response.status===409))throw new AccountChanged();
      if (!response.ok) throw new Error("Section unavailable");
      const section = await response.json();
      if (name === "learningPreferences") {
        const receipt = section as Partial<LearningPreferenceSync> | null;
        if (!receipt || receipt.ownerId !== expectedOwner || (receipt.choices !== null && !isLearningChoices(receipt.choices))) {
          throw new Error("Learning preferences unavailable for this account");
        }
        data[name] = receipt.choices;
      } else {
        data[name] = section;
      }
      availableSections.push(name);
    } catch(error) {
      if(error instanceof AccountChanged)throw error;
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
