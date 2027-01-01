import { journeyPrompt, journeyView, parseJourneyCommand, type JourneyView } from "../../shared/transformation";
import { executeJourneyCommand } from "./transformation-service";

// Lazy DB import preserves the existing isolated chat-handler test seam.
export async function fetchJourneyView(userId: string): Promise<JourneyView | null> {
  const { transformationStore } = await import("./transformation-store");
  const record = await transformationStore.read(userId);
  return record ? record.view??journeyView(record.status, record.completedDays) : null;
}
export async function safeJourneyPrompt(userId?: string): Promise<string> {
  if (!userId) return "";
  try { return journeyPrompt(await fetchJourneyView(userId)); }
  catch { return ""; } // ordinary conversation must still work during migration/outage
}
export async function handleJourneyMessage(message: string, userId?: string) {
  const command = parseJourneyCommand(message);
  if (!command) return null;
  if (!userId) return { response: "Sign in to start or record your personal 90-day journey. We can still learn together here.", actionsTaken: [] };
  try {
    const { transformationStore } = await import("./transformation-store");
    return await executeJourneyCommand(transformationStore, userId, command);
  } catch {
    return { response: "I couldn't access or verify your journey progress right now. Please try again; I won't report a change I can't verify.", actionsTaken: [] };
  }
}
