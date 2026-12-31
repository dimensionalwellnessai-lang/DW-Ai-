import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/hooks/use-auth";
import {
  defaultLearningPreferences, isLearningFormat, normalizeLearningPreferences, type LearningPreferences,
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
  const scope = hasKnownSession ? user ? `owner:${user.id}` : "guest" : undefined;
  const snapshot = useSyncExternalStore(subscribe, () => storedSnapshot(scope), () => null);
  const [failedScope, setFailedScope] = useState<string>();

  function setPreferences(changes: Partial<LearningPreferences>): boolean {
    if (!scope) return false;
    const updated = normalizeLearningPreferences({ ...readPreferences(storedSnapshot(scope)), ...changes });
    try {
      window.localStorage.setItem(storageKey(scope), JSON.stringify(updated));
    } catch {
      setFailedScope(scope);
      return false;
    }
    setFailedScope(undefined);
    window.dispatchEvent(new Event(updatedEvent));
    return true;
  }

  return {
    preferences: readPreferences(snapshot),
    ready: !!scope,
    error: failedScope && failedScope === scope ? "Couldn’t save learning preferences on this device." : null,
    setPreferences,
    reset: () => setPreferences(defaultLearningPreferences),
  };
}
