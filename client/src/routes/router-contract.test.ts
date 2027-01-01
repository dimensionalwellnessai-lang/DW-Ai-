import { describe, expect, it } from "vitest";
import contract from "./router-contract.json";
import { ROUTE_REGISTRY, getMenuRoutes, getRouteByPath, isRouteEnabled } from "./registry";
import { ROUTES } from "@/lib/routes";
import { isFeatureEnabled } from "@/config/featureFlags";

describe("router metadata", () => {
  it("keeps one lookup and a unique ID per declared path", () => {
    const paths = contract.map(({ path }) => path).sort();
    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(ROUTE_REGISTRY.map((r) => r.id)).size).toBe(paths.length);
    expect(ROUTES.map((r) => r.path).sort()).toEqual(paths);
    for (const entry of ROUTE_REGISTRY) {
      const example = entry.path.replace(/:[^/]+/g, "example");
      expect(getRouteByPath(example + "?from=week#item")?.id).toBe(entry.id);
      for (const { to } of entry.actions ?? []) if (to) expect(getRouteByPath(to)).toBeDefined();
      if (entry.guard?.fallbackTo) expect(getRouteByPath(entry.guard.fallbackTo)).toBeDefined();
      if (entry.menuParentId)
        expect(ROUTE_REGISTRY.some((p) => p.id === entry.menuParentId)).toBe(true);
    }
  });
  it("resolves review links without placing account actions or parameters in the menu", () => {
    for (const path of ["/account/delete/", "/accountability/accept-invite/example?via=link"]) {
      expect(getRouteByPath(path)).toMatchObject({ requiresAuth: true, showInMenu: false });
    }
    expect(getRouteByPath("/accountability/accept-invite/")).toBeUndefined();
    expect(getRouteByPath("/accountability/accept-invite/a/b")).toBeUndefined();
    expect(getMenuRoutes().every((r) => !r.path.includes(":"))).toBe(true);
    expect(isRouteEnabled("/shared-attention")).toBe(isFeatureEnabled("sharedAttention"));
    expect(isRouteEnabled("/unknown")).toBe(false);
  });
  it("keeps views in Calendar and retains old bookmarks", () => {
    for (const view of ["month", "week", "day", "agenda", "events"]) {
      expect(getRouteByPath("/calendar?view=" + view)?.id).toBe("calendar-root");
    }
    expect(getRouteByPath("/calendar/month")?.id).toBe("calendar-month-alias");
    expect(getRouteByPath("/calendar/schedule")?.id).toBe("calendar-schedule");
    expect(isRouteEnabled("/switchboard")).toBe(true);
  });
});
