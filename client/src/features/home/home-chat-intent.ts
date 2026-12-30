import { prepareTalkHandoff } from "@/lib/talk-draft-storage";

function hrefForHandoff(id: string | null): string {
  return id ? "/talk?" + new URLSearchParams({ homeIntent: id }) : "/talk";
}

/** URLs carry only an opaque reference. */
export function homeChatIntentHref(ownerId: string | undefined, text: string): string {
  return hrefForHandoff(prepareTalkHandoff(ownerId, text));
}

export function homeComposerDraftHref(ownerId: string | undefined): string {
  return hrefForHandoff(prepareTalkHandoff(ownerId));
}
