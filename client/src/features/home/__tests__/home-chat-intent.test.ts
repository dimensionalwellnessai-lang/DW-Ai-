import { expect, it } from "vitest";
import { homeChatIntentHref, takeHomeChatIntent } from "../home-chat-intent";

const intentId = (href: string) => new URL(href, "https://dwai.invalid").searchParams.get("homeIntent")!;

it("hands off the precise text once for the matching owner without placing it in the address", () => {
  const text = "Discuss my fictional journal entry";
  const href = homeChatIntentHref("owner-a", text);
  expect(href).toMatch(/^\/talk\?homeIntent=\d+$/);
  expect(takeHomeChatIntent("owner-a", intentId(href))).toBe(text);
  expect(takeHomeChatIntent("owner-a", intentId(href))).toBeNull();
});

it("cannot pass an earlier owner's intent to another account or a guest", () => {
  const href = homeChatIntentHref("owner-a", "Fictional private prompt");
  expect(takeHomeChatIntent(undefined, intentId(href))).toBeNull();
  expect(takeHomeChatIntent("owner-a", intentId(href))).toBeNull();
  const guestHref = homeChatIntentHref(undefined, "Fictional guest prompt");
  expect(takeHomeChatIntent("owner-b", intentId(guestHref))).toBeNull();
});
