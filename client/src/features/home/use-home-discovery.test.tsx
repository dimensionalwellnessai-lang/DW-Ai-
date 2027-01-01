// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { discoveryCategories, recommendHomeDiscovery } from "@shared/home-discovery";
import { useHomeDiscovery } from "./use-home-discovery";

const mocks = vi.hoisted(() => ({ owner: undefined as string | undefined, known: true, request: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: mocks.owner ? { id: mocks.owner } : null, hasKnownSession: mocks.known }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: mocks.request }));

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({children}: {children: ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  localStorage.clear();
  mocks.owner = undefined;
  mocks.known = true;
  mocks.request.mockReset();
});

describe("Home Discovery", () => {
  it("keeps all five categories in stable order, mixes useful formats, and matches chosen interests", () => {
    const balanced = recommendHomeDiscovery("balanced", []);
    expect(balanced.map(item => item.category)).toEqual(discoveryCategories.map(category => category.id));
    expect(new Set(balanced.map(item => item.format))).toEqual(new Set(["Article", "Video", "Topic", "Activity"]));
    const outdoors = recommendHomeDiscovery("outdoors", []);
    expect(outdoors[0]).toMatchObject({ id: "collect-three-colors", reason: "You chose the outdoors." });
    const replaced = recommendHomeDiscovery("outdoors", [outdoors[0].id]);
    expect(replaced[0].category).toBe(outdoors[0].category);
    expect(replaced[0].id).not.toBe(outdoors[0].id);
    expect(replaced.slice(1)).toEqual(outdoors.slice(1));
    const read = recommendHomeDiscovery("balanced", [], "read");
    expect(read[0]).toMatchObject({ id: "collect-three-colors", format: "Article" });
    expect(read[3]).toMatchObject({ id: "revisit-a-favorite-story", format: "Article" });
    expect(read[4].format).toBe("Topic");
  });

  it("stores guest focus and dismissal locally across reloads without treating unknown identity as guest", () => {
    mocks.known = false;
    const first = renderHook(useHomeDiscovery, { wrapper: wrapper() });
    expect(first.result.current.items).toEqual([]);
    mocks.known = true;
    first.rerender();
    act(() => first.result.current.setFocus("outdoors"));
    act(() => first.result.current.setApproach("try"));
    const original = first.result.current.items[0];
    act(() => first.result.current.dismiss(original));
    first.unmount();

    const reopened = renderHook(useHomeDiscovery, { wrapper: wrapper() });
    expect(reopened.result.current.focus).toBe("outdoors");
    expect(reopened.result.current.approach).toBe("try");
    expect(reopened.result.current.items[0].category).toBe(original.category);
    expect(reopened.result.current.items.some(item => item.id === original.id)).toBe(false);
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("requires the owner read and a matching write receipt before replacing an account card", async () => {
    mocks.owner = "owner-a";
    const hiddenByOwner: Record<string, string[]> = { "owner-a": [], "owner-b": [] };
    let shouldFail = true;
    mocks.request.mockImplementation(async (method, route, body) => {
      if (method === "GET") {
        const ownerId = new URL(route, "https://example.test").searchParams.get("expectedOwner")!;
        return Response.json({ ownerId, dismissedIds: hiddenByOwner[ownerId] });
      }
      expect(body.expectedOwner).toBe("owner-a");
      if (shouldFail) return Response.json({ ownerId: "owner-b", dismissedId: body.contentId });
      hiddenByOwner[body.expectedOwner].push(body.contentId);
      return Response.json({ ownerId: body.expectedOwner, dismissedId: body.contentId });
    });
    const {result, rerender} = renderHook(useHomeDiscovery, {wrapper: wrapper()});
    expect(result.current.items).toEqual([]);
    await waitFor(() => expect(result.current.items).toHaveLength(5));
    const original = result.current.items[0];
    act(() => result.current.dismiss(original));
    await waitFor(() => expect(result.current.error).toContain("Couldn’t confirm"));
    expect(result.current.items[0]).toEqual(original);

    shouldFail = false;
    act(() => result.current.dismiss(original));
    await waitFor(() => expect(result.current.items).toHaveLength(5));
    await waitFor(() => expect(result.current.items[0].id).not.toBe(original.id));
    expect(result.current.items[0].category).toBe(original.category);
    act(() => result.current.recheck());
    await waitFor(() => expect(result.current.items).toHaveLength(5));
    expect(result.current.items.some(item => item.id === original.id)).toBe(false);

    mocks.owner = "owner-b";
    rerender();
    await waitFor(() => expect(result.current.items[0]?.id).toBe(original.id));
  });
});
