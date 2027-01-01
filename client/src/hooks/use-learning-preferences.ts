import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLearningPreferenceSync } from "@/hooks/use-learning-preference-sync";
import {
  defaultLearningPreferences, isLearningFormat, learningChoices, normalizeLearningPreferences, type LearningPreferences,
} from "@shared/learning-preferences";

const storageKey = (scope: string) => "dw:learning-preferences:v1:" + scope;
const updatedEvent = "dw:learning-preferences-updated";

function storedSnapshot(scope: string | undefined): string | null {
  if (!scope || typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(storageKey(scope));
    if (stored !== null) return stored;
    // Older Discovery preference records may have a format but no pace or depth.
    const discovery = JSON.parse(window.localStorage.getItem("dw:home-discovery:v1:" + scope) ?? "null");
    return isLearningFormat(discovery?.approach) ? JSON.stringify({ format: discovery.approach }) : null;
  } catch {
    return null;
  }
}

function readPreferences(snapshot: string | null): LearningPreferences {
  try {
    return normalizeLearningPreferences(JSON.parse(snapshot ?? "null"));
  } catch {
    return { ...defaultLearningPreferences };
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(updatedEvent, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(updatedEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useLearningPreferences() {
  const { user, hasKnownSession } = useAuth();
  const owner = hasKnownSession ? user?.id : undefined;
  const scope = hasKnownSession ? owner ? `owner:${owner}` : "guest" : undefined;
  const snapshot = useSyncExternalStore(subscribe, () => storedSnapshot(scope), () => null);
  const [failedScope, setFailedScope] = useState<string>();

  function saveToDevice(target: string, changes: Partial<LearningPreferences>): boolean {
    const updated = normalizeLearningPreferences({ ...readPreferences(storedSnapshot(target)), ...changes });
    try {
      window.localStorage.setItem(storageKey(target), JSON.stringify(updated));
    } catch {
      setFailedScope(target);
      return false;
    }
    setFailedScope(undefined);
    window.dispatchEvent(new Event(updatedEvent));
    return true;
  }

  const account = useLearningPreferenceSync(owner, (previousOwner, choices) => { saveToDevice(`owner:${previousOwner}`, choices); });
  const preferences = { ...readPreferences(snapshot), ...account.choices };

  function setPreferences(changes: Partial<LearningPreferences>): boolean {
    if (!scope) return false;
    if (account.checking) {
      const { resetOffers, ...shared } = changes;
      const localSaved = resetOffers === undefined || saveToDevice(scope, { resetOffers });
      return Object.keys(shared).length === 0 && localSaved;
    }
    if (!account.choices) return saveToDevice(scope, changes);

    const { resetOffers, ...shared } = changes;
    const localSaved = resetOffers === undefined || saveToDevice(scope, { resetOffers });
    const updated = learningChoices(normalizeLearningPreferences({ ...account.choices, ...shared }));
    const accountChanged = updated.format !== account.choices.format || updated.pace !== account.choices.pace || updated.depth !== account.choices.depth;
    return (!accountChanged || account.change({ action: "update", choices: updated })) && localSaved;
  }

  return {
    preferences,
    ready: !!scope,
    error: failedScope && failedScope === scope ? "Couldn’t save learning preferences on this device." : null,
    setPreferences,
    reset: () => setPreferences(defaultLearningPreferences),
    sync: {
      available: account.available, ready: account.ready, checking: account.checking, enabled: account.enabled, pending: account.pending, error: account.error,
      enable: () => account.change({ action: "enable", choices: learningChoices(readPreferences(storedSnapshot(scope))) }),
      disable: () => account.change({ action: "disable" }),
      recheck: account.recheck,
    },
  };
}
