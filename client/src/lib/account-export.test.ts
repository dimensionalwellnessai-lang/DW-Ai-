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

  it("discards an in-progress export after an account change",async()=>{
    const request=vi.fn().mockResolvedValueOnce(Response.json([{title:"private"}])).mockResolvedValueOnce(new Response("",{status:409}));
    await expect(collectAccountExport(request,"a")).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("exports only the confirmed owner’s shared learning choices", async () => {
    const choices = { format: "listen", pace: "quick", depth: "overview" };
    const endpoint = "/api/learning-preferences/sync?expectedOwner=fictional-a";
    const request = vi.fn(async (url: RequestInfo | URL) => Response.json(url === endpoint
      ? { ownerId: "fictional-a", revision: 4, choices } : null));
    const result = await collectAccountExport(request, "fictional-a");
    expect(result).toHaveProperty("learningPreferences", choices);
    expect(request).toHaveBeenCalledWith(endpoint, { credentials:"include",cache:"no-store",headers:{"X-DWAI-Owner":"fictional-a"} });

    const wrongOwner = await collectAccountExport(async url => Response.json(url === endpoint
      ? { ownerId: "fictional-b", revision: 1, choices } : null), "fictional-a");
    expect(wrongOwner).not.toHaveProperty("learningPreferences");
    expect(wrongOwner.exportStatus.unavailableSections).toEqual(["learningPreferences"]);

    const disabled = await collectAccountExport(async url => Response.json(url === endpoint
      ? { ownerId: "fictional-a", revision: 5, choices: null } : null), "fictional-a");
    expect(disabled).toHaveProperty("learningPreferences", null);
  });
});
