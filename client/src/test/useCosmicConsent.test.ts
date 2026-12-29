import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import {
  useCosmicConsent,
  getCosmicConsent,
  COSMIC_CONSENT_KEY,
  type CosmicConsent,
} from "../hooks/use-cosmic-consent";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock("../hooks/use-auth", () => ({ useAuth: () => auth }));

const request = vi.fn();

function renderConsent() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(useCosmicConsent, {
    wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
  });
}

// ─── localStorage mock ─────────────────────────────────────────────────────────

const store: Record<string, string> = {};

const localStorageMock = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => { store[key] = value; },
  removeItem: (key: string) => { delete store[key]; },
  clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
};

vi.stubGlobal("localStorage", localStorageMock);

// ─── helpers ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorageMock.clear();
  auth.user = null;
  auth.isLoading = false;
  request.mockReset();
  vi.stubGlobal("fetch", request);
});

// ─── tests ─────────────────────────────────────────────────────────────────────

describe("useCosmicConsent", () => {
  it("returns default off values when localStorage is empty", () => {
    const { result } = renderConsent();
    expect(result.current.consent).toEqual<CosmicConsent>({
      useAstrologyInGuidance: false,
      useNumerologyInGuidance: false,
    });
  });

  it("reads persisted consent from localStorage on mount", () => {
    const saved: CosmicConsent = { useAstrologyInGuidance: true, useNumerologyInGuidance: false };
    localStorageMock.setItem(COSMIC_CONSENT_KEY, JSON.stringify(saved));

    const { result } = renderConsent();
    expect(result.current.consent.useAstrologyInGuidance).toBe(true);
    expect(result.current.consent.useNumerologyInGuidance).toBe(false);
  });

  it("update() changes consent state and persists to localStorage", () => {
    const { result } = renderConsent();

    act(() => {
      result.current.update("useAstrologyInGuidance", true);
    });

    expect(result.current.consent.useAstrologyInGuidance).toBe(true);

    const persisted = JSON.parse(localStorageMock.getItem(COSMIC_CONSENT_KEY) ?? "{}") as CosmicConsent;
    expect(persisted.useAstrologyInGuidance).toBe(true);
  });

  it("update() of one field does not affect the other", () => {
    const { result } = renderConsent();

    act(() => {
      result.current.update("useNumerologyInGuidance", true);
    });

    expect(result.current.consent.useNumerologyInGuidance).toBe(true);
    expect(result.current.consent.useAstrologyInGuidance).toBe(false);
  });

  it("update() can disable a previously enabled toggle", () => {
    const saved: CosmicConsent = { useAstrologyInGuidance: true, useNumerologyInGuidance: true };
    localStorageMock.setItem(COSMIC_CONSENT_KEY, JSON.stringify(saved));

    const { result } = renderConsent();

    act(() => {
      result.current.update("useAstrologyInGuidance", false);
    });

    expect(result.current.consent.useAstrologyInGuidance).toBe(false);
    expect(result.current.consent.useNumerologyInGuidance).toBe(true);
  });

  it("loads separate account consent and never falls back to guest consent on failure", async () => {
    localStorageMock.setItem(COSMIC_CONSENT_KEY, JSON.stringify({ useNumerologyInGuidance: true }));
    auth.user = { id: "first-account" };
    request.mockResolvedValueOnce(Response.json({ useAstrologyInGuidance: true }));

    const { result, rerender } = renderConsent();
    expect(result.current.disabled).toBe(true);
    await waitFor(() => expect(result.current.consent.useAstrologyInGuidance).toBe(true));
    expect(result.current.consent.useNumerologyInGuidance).toBe(false);

    auth.user = { id: "second-account" };
    request.mockResolvedValueOnce(new Response(null, { status: 503 }));
    rerender();
    expect(result.current.consent).toEqual({ useAstrologyInGuidance: false, useNumerologyInGuidance: false });
    await waitFor(() => expect(result.current.unavailable).toBe(true));
    expect(result.current.consent.useNumerologyInGuidance).toBe(false);

    auth.user = null;
    rerender();
    expect(result.current.consent.useNumerologyInGuidance).toBe(true);
    expect(result.current.consent.useAstrologyInGuidance).toBe(false);
  });

  it("saves a single account field without rewriting guest preferences", async () => {
    auth.user = { id: "first-account" };
    request.mockResolvedValueOnce(Response.json({ useNumerologyInGuidance: true }));
    request.mockResolvedValueOnce(Response.json({ useAstrologyInGuidance: true, useNumerologyInGuidance: true }));

    const { result } = renderConsent();
    await waitFor(() => expect(result.current.consent.useNumerologyInGuidance).toBe(true));
    await act(() => result.current.update("useAstrologyInGuidance", true));

    expect(request).toHaveBeenLastCalledWith("/api/cosmic/consent", expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ useAstrologyInGuidance: true }),
    }));
    await waitFor(() => expect(result.current.consent.useAstrologyInGuidance).toBe(true));
    expect(localStorageMock.getItem(COSMIC_CONSENT_KEY)).toBeNull();
  });
});

describe("getCosmicConsent (read-only helper)", () => {
  it("returns defaults when localStorage is empty", () => {
    const consent = getCosmicConsent();
    expect(consent).toEqual<CosmicConsent>({
      useAstrologyInGuidance: false,
      useNumerologyInGuidance: false,
    });
  });

  it("returns persisted values from localStorage", () => {
    const saved: CosmicConsent = { useAstrologyInGuidance: false, useNumerologyInGuidance: true };
    localStorageMock.setItem(COSMIC_CONSENT_KEY, JSON.stringify(saved));

    const consent = getCosmicConsent();
    expect(consent.useNumerologyInGuidance).toBe(true);
    expect(consent.useAstrologyInGuidance).toBe(false);
  });

  it("handles corrupt localStorage data gracefully", () => {
    localStorageMock.setItem(COSMIC_CONSENT_KEY, "not-valid-json");
    const consent = getCosmicConsent();
    expect(consent).toEqual<CosmicConsent>({
      useAstrologyInGuidance: false,
      useNumerologyInGuidance: false,
    });
  });

  it("does not treat old shared consent as a guest opt-in", () => {
    const legacy = JSON.stringify({ useAstrologyInGuidance: true, useNumerologyInGuidance: true });
    localStorageMock.setItem("dw_cosmic_consent", legacy);
    expect(getCosmicConsent()).toEqual({ useAstrologyInGuidance: false, useNumerologyInGuidance: false });
    expect(localStorageMock.getItem("dw_cosmic_consent")).toBe(legacy);
  });
});
