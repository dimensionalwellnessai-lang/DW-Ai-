import { afterEach, expect, it } from "vitest";
import { readTalkDeviceSession, talkDeviceKey, writeTalkDeviceSession } from "./talk-device-storage";

afterEach(() => localStorage.clear());

it("restores an owner's exact conversation and imported context without exposing it to another profile", () => {
  const session = {
    id: "fictional-session",
    messages: [{ role: "user", content: "Fictional account message" }],
    systemContext: "Fictional imported context",
  };
  writeTalkDeviceSession("alpha:owner", session);

  expect(readTalkDeviceSession("alpha:owner")).toEqual(session);
  expect(readTalkDeviceSession("beta")).toBeNull();
  expect(readTalkDeviceSession()).toBeNull();
  expect(talkDeviceKey("draft", "alpha:owner")).not.toBe(talkDeviceKey("draft", "alpha%3Aowner"));
});

it("keeps guest conversations separate and leaves ambiguous legacy history untouched", () => {
  const legacy = JSON.stringify([{ role: "user", content: "Unassigned fictional legacy message" }]);
  localStorage.setItem("dw_talk_messages", legacy);
  expect(readTalkDeviceSession()).toBeNull();
  expect(readTalkDeviceSession("alpha")).toBeNull();

  const guestSession = { id: "fictional-guest-session", messages: [{ role: "user", content: "Fictional guest message" }] };
  writeTalkDeviceSession(undefined, guestSession);
  expect(readTalkDeviceSession()).toEqual(guestSession);
  expect(readTalkDeviceSession("alpha")).toBeNull();
  expect(localStorage.getItem("dw_talk_messages")).toBe(legacy);
});
