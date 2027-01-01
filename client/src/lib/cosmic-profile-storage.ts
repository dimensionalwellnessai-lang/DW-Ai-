const LEGACY_NUMEROLOGY_KEY = "dw_cosmic_numerology";

export interface NumerologyData {
  fullName: string;
  birthDate: string;
}

export function cosmicStorageKey(key: string, ownerId: string | null): string {
  return ownerId === null ? `${key}:guest` : `${key}:owner:${encodeURIComponent(ownerId)}`;
}

function readNumerology(key: string): NumerologyData | null {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!data || typeof data !== "object" || !("birthDate" in data)) return null;
    if (typeof data.birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.birthDate)) return null;
    return {
      birthDate: data.birthDate,
      fullName: "fullName" in data && typeof data.fullName === "string" ? data.fullName : "",
    };
  } catch {
    return null;
  }
}

export function loadNumerologyProfile(ownerId: string | null): NumerologyData | null {
  return readNumerology(cosmicStorageKey(LEGACY_NUMEROLOGY_KEY, ownerId));
}

export function saveNumerologyProfile(ownerId: string | null, data: NumerologyData): void {
  localStorage.setItem(cosmicStorageKey(LEGACY_NUMEROLOGY_KEY, ownerId), JSON.stringify(data));
}

export function hasLegacyNumerologyProfile(): boolean {
  return readNumerology(LEGACY_NUMEROLOGY_KEY) !== null;
}

/** A recovered profile contains only values supplied by the current person. */
export function recoverNumerologyProfile(ownerId: string | null, entered: NumerologyData): boolean {
  if (loadNumerologyProfile(ownerId)) return false;
  const legacy = readNumerology(LEGACY_NUMEROLOGY_KEY);
  if (
    !legacy ||
    legacy.birthDate !== entered.birthDate ||
    legacy.fullName.trim().toLocaleLowerCase() !== entered.fullName.trim().toLocaleLowerCase()
  ) return false;
  saveNumerologyProfile(ownerId, entered);
  return true;
}
