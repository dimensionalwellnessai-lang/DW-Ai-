const groups = {
  kitchen: "Kitchen, allergy profiles, saved recipes and grocery list",
  practice: "Workout in progress and logged sets",
};
export type GuestGroup = keyof typeof groups;

export function lakeKey(name: string, ownerId?: string) {
  return "dwai.lake.1:" + name + (ownerId ? ":owner:" + encodeURIComponent(ownerId) : ":guest");
}

// Only this tab's unfinished work is eligible. Never scan other owners, photos,
// requests or chat archives. Keep the source available even after a failed write.
function candidate(group: GuestGroup) {
  const value = JSON.parse(sessionStorage.getItem(lakeKey(group)) ?? "null");
  if (!value || typeof value !== "object") return null;
  if (group === "practice") {
    if (
      !Array.isArray(value.sequence) ||
      !value.sequence.length ||
      !Array.isArray(value.logs) ||
      value.remote
    )
      return null;
    const { sequence, logs, index, seconds, guided } = value;
    return { sequence, logs, index, seconds, guided };
  }
  const { person, profiles, stock, groceries, budget, saved, recipe, step } = value;
  if (
    !profiles?.[person] ||
    !["Fridge", "Pantry", "Freezer"].every((key) => Array.isArray(stock?.[key])) ||
    !Array.isArray(groceries) ||
    !Array.isArray(saved)
  )
    return null;
  return { person, profiles, stock, groceries, budget, saved, recipe, step };
}

export function guestChoices() {
  return (Object.keys(groups) as GuestGroup[]).flatMap((group) => {
    try {
      return candidate(group) ? [{ group, label: groups[group] }] : [];
    } catch {
      return [];
    }
  });
}

export function copySelectedGuestWork(ownerId: string, selection: GuestGroup[]) {
  const copied: GuestGroup[] = [];
  if (!ownerId) return copied;
  for (const group of selection) {
    try {
      if (!Object.hasOwn(groups, group)) continue;
      const data = candidate(group);
      const key = lakeKey(group, ownerId);
      if (!data || localStorage.getItem(key) !== null) continue;
      const payload = JSON.stringify(
        group === "practice"
          ? { ...data, requestId: crypto.randomUUID() }
          : { ...data, cookingId: crypto.randomUUID() }
      );
      localStorage.setItem(key, payload);
      if (localStorage.getItem(key) === payload) copied.push(group);
    } catch {
      /* caller reports incomplete copies */
    }
  }
  return copied;
}
