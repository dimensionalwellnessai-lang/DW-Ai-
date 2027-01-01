import { afterEach, expect, it } from "vitest";
import { homeChatIntentHref, homeComposerDraftHref } from "../home-chat-intent";
import { acceptTalkHandoff, readTalkDrafts, writeActiveDraft, writeHomeDraft } from "@/lib/talk-draft-storage";

const intentId = (href: string) => new URL(href, "https://dwai.invalid").searchParams.get("homeIntent")!;
afterEach(() => { localStorage.clear(); sessionStorage.clear(); });

it("hands off the precise text once for the matching owner without placing it in the address", () => {
  const text = "Discuss my fictional journal entry";
  const href = homeChatIntentHref("owner-a", text);
  expect(href).toMatch(/^\/talk\?homeIntent=[\w-]+$/);
  expect(acceptTalkHandoff("owner-a", intentId(href)).active?.text).toBe(text);
  writeActiveDraft("owner-a", "Edited after opening");
  expect(acceptTalkHandoff("owner-a", intentId(href)).active?.text).toBe("Edited after opening");
});

it("cannot pass an earlier owner's intent to another account or a guest", () => {
  const href = homeChatIntentHref("owner-a", "Fictional private prompt");
  expect(acceptTalkHandoff(undefined, intentId(href)).active).toBeNull();
  expect(acceptTalkHandoff("owner-b", intentId(href)).active).toBeNull();
  expect(acceptTalkHandoff("owner-a", intentId(href)).active?.text).toBe("Fictional private prompt");
  const guestHref = homeChatIntentHref(undefined, "Fictional guest prompt");
  expect(acceptTalkHandoff("owner-b", intentId(guestHref)).active).toBeNull();
});

it("transfers the Home composer exactly once and keeps a regular Home suggestion separate", () => {
  writeHomeDraft("owner-a", "  Home text\nsecond line ");
  writeActiveDraft("owner-a", "Earlier Talk discussion");
  homeChatIntentHref("owner-a", "An unrelated suggestion");
  expect(readTalkDrafts("owner-a").home).toBe("  Home text\nsecond line ");
  const href = homeComposerDraftHref("owner-a");
  expect(homeComposerDraftHref("owner-a")).toBe("/talk");
  expect(readTalkDrafts("owner-a").active?.text).toBe("Earlier Talk discussion");
  const drafts = acceptTalkHandoff("owner-a", intentId(href));
  expect(drafts.active?.text).toBe("  Home text\nsecond line ");
  expect(drafts.recoverable.map(draft => draft.text)).toEqual(["Earlier Talk discussion"]);
});
