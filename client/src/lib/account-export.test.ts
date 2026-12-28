import { describe, expect, it, vi } from "vitest";
import { ACCOUNT_EXPORT_SECTIONS, collectAccountExport } from "./account-export";

describe("account export recovery", () => {
  it("distinguishes valid empty sections from failures, including non-JSON responses", async () => {
    const request = vi.fn(async (url: RequestInfo | URL) => {
      if (url === ACCOUNT_EXPORT_SECTIONS.dwKnowledge) return new Response("unavailable", { status: 503 });
      if (url === ACCOUNT_EXPORT_SECTIONS.privateLifeOs) return new Response("not JSON");
      if (url === ACCOUNT_EXPORT_SECTIONS.transitions) throw new Error("offline");
      return Response.json(null);
    });
    const result = await collectAccountExport(request);
    expect(result.exportStatus.complete).toBe(false);
    expect(result.exportStatus.unavailableSections).toEqual(["privateLifeOs", "dwKnowledge", "transitions"]);
    expect(result.exportStatus.availableSections).toContain("transformation");
    expect(result).toHaveProperty("transformation", null);
    expect(result).not.toHaveProperty("privateLifeOs");
    expect(request).toHaveBeenCalledTimes(Object.keys(ACCOUNT_EXPORT_SECTIONS).length);
  });
  it("reports all sections unavailable rather than pretending to export", async () => {
    const result = await collectAccountExport(async () => new Response("unauthorized", {status:401}));
    expect(result.exportStatus.availableSections).toEqual([]);
    expect(result.exportStatus.complete).toBe(false);
    expect(result.exportStatus.unavailableSections).toHaveLength(Object.keys(ACCOUNT_EXPORT_SECTIONS).length);
  });
  it("reports a complete requested-section export only when all succeed", async () => {
    const result = await collectAccountExport(async () => Response.json([]));
    expect(result.exportStatus.complete).toBe(true);
    expect(result.exportStatus.unavailableSections).toEqual([]);
  });
});
