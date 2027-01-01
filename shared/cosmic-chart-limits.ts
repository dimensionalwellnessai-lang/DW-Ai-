export const APPROXIMATE_CHART_NOTE =
  "Placements use simplified calculations for reflection. Birth angles are estimates based on time, without resolving your birthplace or timezone. House calculations are not included.";

export const APPROXIMATE_SIDEREAL_NOTE = "Sidereal placements use an approximate 24° offset.";

const CHART_ANGLE_PLACEMENTS = new Set(["Ascendant", "Descendant", "Midheaven", "MC", "Imum Coeli", "IC", "Vertex"]);

export function hasBirthTime(birthTime: string | null | undefined): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(birthTime ?? "");
}

export function hasChartAngleInputs(
  birthTime: string | null | undefined,
  birthPlace: string | null | undefined,
): boolean {
  return hasBirthTime(birthTime) && Boolean(birthPlace?.trim());
}

export function omitUnknownChartAngles<T extends { planet: string }>(
  placements: T[],
  birthTime: string | null | undefined,
  birthPlace: string | null | undefined,
): T[] {
  return hasChartAngleInputs(birthTime, birthPlace)
    ? placements
    : placements.filter(placement => !CHART_ANGLE_PLACEMENTS.has(placement.planet));
}

export function missingChartAngleNote(
  birthTime: string | null | undefined,
  birthPlace: string | null | undefined,
): string | null {
  const missingTime = !hasBirthTime(birthTime);
  const missingPlace = !birthPlace?.trim();
  if (missingTime && missingPlace) return "Birth time and place are unknown. Planetary estimates use noon, and birth angles are hidden.";
  if (missingTime) return "Birth time is unknown. Planetary estimates use noon, and birth angles are hidden.";
  if (missingPlace) return "Birthplace is unknown. Rising and other birth angles are hidden.";
  return null;
}
