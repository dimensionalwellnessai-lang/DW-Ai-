export const learningFormatChoices = [
  { id: "anything", label: "Anything" },
  { id: "read", label: "Read" },
  { id: "watch", label: "Watch" },
  { id: "listen", label: "Listen" },
  { id: "chat", label: "Chat" },
  { id: "try", label: "Try it" },
] as const;

export const learningPaceChoices = [
  { id: "flexible", label: "Flexible" },
  { id: "one-step", label: "One step at a time" },
  { id: "steady", label: "Steady" },
  { id: "quick", label: "Quick" },
] as const;

export const learningDepthChoices = [
  { id: "flexible", label: "Flexible" },
  { id: "overview", label: "Start with an overview" },
  { id: "detailed", label: "Go into detail" },
] as const;

export type LearningFormat = (typeof learningFormatChoices)[number]["id"];
export type LearningPace = (typeof learningPaceChoices)[number]["id"];
export type LearningDepth = (typeof learningDepthChoices)[number]["id"];

export interface LearningChoices {
  format: LearningFormat;
  pace: LearningPace;
  depth: LearningDepth;
}

export interface LearningPreferences extends LearningChoices {
  resetOffers: boolean;
}

export interface LearningPreferenceSync {
  ownerId: string;
  revision: number;
  choices: LearningChoices | null;
}

export type LearningSyncAction = { action: "enable" | "update"; choices: LearningChoices } | { action: "disable" };
export const learningPreferenceSyncPath = "/api/learning-preferences/sync";

export function learningChoices({ format, pace, depth }: LearningChoices): LearningChoices {
  return { format, pace, depth };
}

export const defaultLearningPreferences: Readonly<LearningPreferences> = {
  format: "anything", pace: "flexible", depth: "flexible", resetOffers: false,
};

export function isLearningFormat(value: unknown): value is LearningFormat {
  return learningFormatChoices.some(choice => choice.id === value);
}

export function isLearningPace(value: unknown): value is LearningPace {
  return learningPaceChoices.some(choice => choice.id === value);
}

export function isLearningDepth(value: unknown): value is LearningDepth {
  return learningDepthChoices.some(choice => choice.id === value);
}

export function isLearningChoices(value: unknown): value is LearningChoices {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 3) return false;
  const choices = value as Partial<LearningChoices>;
  return isLearningFormat(choices.format) && isLearningPace(choices.pace) && isLearningDepth(choices.depth);
}

export function normalizeLearningPreferences(value: unknown): LearningPreferences {
  if (!value || typeof value !== "object") return { ...defaultLearningPreferences };
  const preferences = value as Partial<LearningPreferences>;
  return {
    format: isLearningFormat(preferences.format) ? preferences.format : defaultLearningPreferences.format,
    pace: isLearningPace(preferences.pace) ? preferences.pace : defaultLearningPreferences.pace,
    depth: isLearningDepth(preferences.depth) ? preferences.depth : defaultLearningPreferences.depth,
    resetOffers: preferences.resetOffers === true,
  };
}
