import { storage } from "../storage";
export async function getSavedInterests(userId: string): Promise<string[]> {
  const interests = await storage.getUserInterests(userId);
  if (!interests) return [];
  return Array.from(new Set([...(interests.deepDives ?? []), ...(interests.currentObsessions ?? []), ...(interests.popCulture ?? []), ...(interests.spiritualCuriosity ?? [])])).filter(value => value.trim());
}
