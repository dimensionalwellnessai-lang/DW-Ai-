import { talkDeviceKey } from "@/lib/talk-device-storage";

export type TalkDraft = { id: string; text: string };
type ComposerState = {
  home: string;
  active: TalkDraft | null;
  recoverable: TalkDraft[];
  handoffs: TalkDraft[];
  legacy?: true;
  volatile?: true;
};

const inMemory = new Map<string, ComposerState>();
const empty = (): ComposerState => ({ home: "", active: null, recoverable: [], handoffs: [] });

function makeDraft(text: string): TalkDraft {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return { id, text };
}

function isDraft(value: unknown): value is TalkDraft {
  if (!value || typeof value !== "object") return false;
  const { id, text } = value as Partial<TalkDraft>;
  return typeof id === "string" && typeof text === "string";
}

function readStorage(key: string, scope: "tab" | "device"): string | null {
  try { return (scope === "tab" ? sessionStorage : localStorage).getItem(key); }
  catch { return null; }
}

export function readTalkDrafts(ownerId?: string): ComposerState {
  const key = talkDeviceKey("composer", ownerId);
  const memory = inMemory.get(key);
  if (memory) return memory;
  try {
    const raw = readStorage(key, "tab") ?? readStorage(key, "device");
    if (raw) {
      const state = JSON.parse(raw) as Partial<ComposerState>;
      return {
        home: typeof state?.home === "string" ? state.home : "",
        active: isDraft(state?.active) ? state.active : null,
        recoverable: Array.isArray(state?.recoverable) ? state.recoverable.filter(isDraft) : [],
        handoffs: Array.isArray(state?.handoffs) ? state.handoffs.filter(isDraft) : [],
      };
    }
  } catch { /* device storage is optional */ }
  const legacyKey = talkDeviceKey("draft", ownerId);
  const oldDraft = readStorage(legacyKey, "tab") ?? readStorage(legacyKey, "device");
  return oldDraft ? { ...empty(), active: { id: "previous-talk-draft", text: oldDraft }, legacy: true } : empty();
}

/** A draft transfer and the backup of the previous draft share one record. */
function change(ownerId: string | undefined, update: (state: ComposerState) => ComposerState): ComposerState {
  const key = talkDeviceKey("composer", ownerId);
  const current = readTalkDrafts(ownerId);
  const next = update(current);
  if (next === current) return next;
  const saved = { home: next.home, active: next.active, recoverable: next.recoverable, handoffs: next.handoffs };
  const raw = JSON.stringify(saved);
  try {
    localStorage.setItem(key, raw);
    inMemory.delete(key);
    try {
      localStorage.removeItem(talkDeviceKey("draft", ownerId));
      sessionStorage.removeItem(key);
      sessionStorage.removeItem(talkDeviceKey("draft", ownerId));
    } catch { /* local write already committed */ }
  } catch {
    try {
      sessionStorage.setItem(key, raw);
      inMemory.delete(key);
    } catch {
      const retained = { ...saved, volatile: true as const };
      inMemory.set(key, retained);
      return retained;
    }
  }
  return saved;
}

export function migrateTalkDraft(ownerId: string | undefined) {
  return change(ownerId, state => state.legacy ? { ...state } : state);
}

export function writeHomeDraft(ownerId: string | undefined, text: string) {
  return change(ownerId, state => ({ ...state, home: text }));
}

export function writeActiveDraft(ownerId: string | undefined, value: string | ((text: string) => string)) {
  return change(ownerId, state => {
    const text = typeof value === "function" ? value(state.active?.text ?? "") : value;
    if (text === (state.active?.text ?? "")) return state;
    return { ...state, active: text ? (state.active ? { ...state.active, text } : makeDraft(text)) : null };
  });
}

function selectDraft(state: ComposerState, active: TalkDraft | null): ComposerState {
  const existing = state.recoverable.filter(draft => draft.id !== active?.id && draft.text !== active?.text);
  const previous = state.active;
  const recoverable = previous?.text.trim() && previous.id !== active?.id && previous.text !== active?.text
    ? [previous, ...existing.filter(draft => draft.id !== previous.id && draft.text !== previous.text)] : existing;
  return { ...state, active, recoverable };
}

export function chooseTalkDraft(ownerId: string | undefined, text: string) {
  return change(ownerId, state => state.active?.text === text ? state : selectDraft(state, text ? makeDraft(text) : null));
}

export function restoreTalkDraft(ownerId: string | undefined, id: string) {
  return change(ownerId, state => {
    const draft = state.recoverable.find(item => item.id === id);
    return draft ? selectDraft(state, draft) : state;
  });
}

export function prepareTalkHandoff(ownerId: string | undefined, text?: string): string | null {
  let id: string | null = null;
  change(ownerId, state => {
    const draftText = text ?? state.home;
    if (!draftText.trim()) return state;
    const draft = makeDraft(draftText);
    id = draft.id;
    return { ...state, home: text === undefined ? "" : state.home, handoffs: [...state.handoffs, draft] };
  });
  return id;
}

export function acceptTalkHandoff(ownerId: string | undefined, id: string) {
  return change(ownerId, state => {
    const incoming = state.handoffs.find(draft => draft.id === id);
    return incoming ? { ...selectDraft(state, incoming), handoffs: state.handoffs.filter(draft => draft.id !== id) } : state;
  });
}
