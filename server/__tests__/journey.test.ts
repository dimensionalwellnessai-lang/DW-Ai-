import { expect, it, vi, afterEach } from "vitest";
import { calendarBusy, seal, available } from "../lib/journey-calendar";
import { elapsed, localDay, type Journey } from "@shared/journey";
afterEach(() => {
  vi.unstubAllEnvs();
});
it("uses local dates across daylight saving and maintenance", () => {
  const timezone = "America/Los_Angeles";
  const p = { timezone, start: "2026-03-08" } as Journey;
  expect(localDay(Date.parse("2026-03-09T06:59Z"), timezone)).toEqual(p.start);
  expect(elapsed(p, Date.parse("2026-03-09T07:00Z"))).toBe(1);
  expect(elapsed(p, Date.parse("2026-06-06T08:00Z"))).toBe(90);
});
it("protects credentials, reads busy intervals only and rejects incomplete calendars", async () => {
  vi.stubEnv("DW_CALENDAR_ENABLED", "false");
  expect(available()).toBe(false);
  vi.stubEnv("DW_CALENDAR_ENABLED", "true")
    .stubEnv("DW_PUBLIC_ORIGIN", "https://example.test")
    .stubEnv("DW_GOOGLE_CLIENT_ID", "test")
    .stubEnv("DW_GOOGLE_CLIENT_SECRET", "test")
    .stubEnv("DW_CALENDAR_KEY", "aa".repeat(32));
  const token = seal("owner", "private");
  const busy = [{ start: "2026-12-27T10:00:00Z", end: "2026-12-27T11:00:00Z" }];
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ access_token: "test" }))
    .mockResolvedValueOnce(Response.json({ calendars: { primary: { busy } } }));
  await expect(calendarBusy("other", token, 0, 1000, send)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  expect(await calendarBusy("owner", token, 0, 1000, send)).toEqual(busy);
  expect(send.mock.calls[1][0]).toBe("https://www.googleapis.com/calendar/v3/freeBusy");
  send
    .mockResolvedValueOnce(Response.json({ access_token: "test" }))
    .mockResolvedValueOnce(Response.json({ calendars: { primary: { busy: [], errors: [{}] } } }));
  await expect(calendarBusy("owner", token, 0, 1000, send)).rejects.toThrow();
});
