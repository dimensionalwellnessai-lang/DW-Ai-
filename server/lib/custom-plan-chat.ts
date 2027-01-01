import { isCustomPlanCommand, report } from "../../shared/journey";

export async function handleCustomPlanMessage(message: string, userId?: string) {
  if (!isCustomPlanCommand(message)) return null;
  if (!userId) return { response: "Sign in to see your saved custom practice plan.", actionsTaken: [] };
  try {
    const { readJourneyView } = await import("./journey");
    return { response: report(await readJourneyView(userId)) + "\nOpen My Plan to record an outcome or book time. Your guided Becoming Me lessons are separate.", actionsTaken: [] };
  } catch {
    return { response: "I couldn't verify your custom practice plan. Please retry in My Plan.", actionsTaken: [] };
  }
}
