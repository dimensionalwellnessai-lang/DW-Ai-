type TalkDeviceRecord = "session" | "history" | "plans" | "draft" | "composer" | "spoken-replies";

export function talkDeviceKey(record: TalkDeviceRecord, ownerId?: string) {
  const scope = ownerId ? `owner:${encodeURIComponent(ownerId)}` : "guest";
  return `dw:talk:${record}:${scope}`;
}

interface TalkDeviceSession<Message> {
  id: string;
  messages: Message[];
  systemContext?: string;
  useLearningPreferences?: boolean;
}

export function readTalkDeviceSession<Message>(ownerId?: string): TalkDeviceSession<Message> | null {
  try {
    const raw = localStorage.getItem(talkDeviceKey("session", ownerId));
    if (!raw) return null;
    const session = JSON.parse(raw) as TalkDeviceSession<Message> | null;
    if (session && typeof session.id === "string" && Array.isArray(session.messages) && session.messages.length) {
      return session;
    }
  } catch { /* optional device storage */ }
  return null;
}

export function writeTalkDeviceSession<Message>(ownerId: string | undefined, session: TalkDeviceSession<Message>): void {
  localStorage.setItem(talkDeviceKey("session", ownerId), JSON.stringify(session));
}
