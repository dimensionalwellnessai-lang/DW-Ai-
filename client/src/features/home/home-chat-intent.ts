let sequence = 0;
let pending: { id: string; ownerId?: string; text: string } | null = null;

export function homeChatIntentHref(ownerId: string | undefined, text: string): string {
  const id = String(++sequence);
  pending = { id, ownerId, text };
  return `/talk?homeIntent=${id}`;
}

export function takeHomeChatIntent(ownerId: string | undefined, id: string): string | null {
  if (pending?.id !== id) return null;
  const intent = pending;
  pending = null;
  return intent.ownerId === ownerId ? intent.text : null;
}
