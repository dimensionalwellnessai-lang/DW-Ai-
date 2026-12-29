import { BIRTH_CHART_KEY, loadBirthDataFor } from "./birth-data-storage";

export function clearDeletedAccountDeviceState(ownerId: string): void {
  const rawSuffix = ":" + ownerId;
  const ownedSuffix = ":owner:" + encodeURIComponent(ownerId);
  const affirmationPrefix = "dw_daily_affirmation_" + ownerId + "_";

  for (const storage of [localStorage, sessionStorage]) {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (key && /^dw(?:ai)?[_.:]/.test(key) && (
        key.endsWith(ownedSuffix) || key.endsWith(rawSuffix) || key.startsWith(affirmationPrefix)
      )) storage.removeItem(key);
    }
  }
  if (loadBirthDataFor(ownerId)) localStorage.removeItem(BIRTH_CHART_KEY);
}
