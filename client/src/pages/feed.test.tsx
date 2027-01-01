// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import FeedPage from "./feed";

const mocks = vi.hoisted(() => ({
  owner: null as string | null,
  request: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: mocks.owner ? { id: mocks.owner } : null, hasKnownSession: true }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/components/page-header", () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock("@/lib/queryClient", () => ({
  apiRequest: mocks.request,
  parseApiError: (error: Error) => error.message,
}));

const discovery = {
  id: "discovery-fixture",
  title: "What buildings tell us",
  description: "Learn how an architect thinks.",
  type: "article",
  source: "Fictional archive",
  url: "https://example.test/architecture",
  duration: "5 min read",
};
const savedDiscovery = { ...discovery, id: "saved-fixture", userId: "owner-fixture" };

function showExplore(path: string) {
  window.history.replaceState({}, "", path);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><FeedPage /></QueryClientProvider>);
}

describe("Explore continuity", () => {
  beforeEach(() => {
    mocks.owner = null;
    mocks.request.mockReset();
    mocks.toast.mockReset();
  });

  it("researches local guides and offers a source only on explicit navigation", async () => {
    showExplore("/feed?tab=research");
    fireEvent.click(screen.getByRole("button", { name: "Science" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search local guides" }), { target: { value: "shadow" } });
    fireEvent.click(screen.getByRole("link", { name: /Track a shadow/ }));
    expect(await screen.findByRole("heading", { name: "Track a shadow" })).toBeInTheDocument();
    const source = screen.getByRole("link", { name: "Changing Shadows" });
    expect(source).toHaveAttribute("href", "https://sunearthday.nasa.gov/2007/materials/changing_shadows.pdf");
    expect(source).toHaveAttribute("rel", "noopener noreferrer");
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("offers a sign-in return path for Saved and makes no owned guest requests", async () => {
    mocks.request.mockResolvedValue(Response.json({ items: [discovery], hasMore: false, nextCursor: null }));
    showExplore("/feed?tab=saved&filter=article");
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(new URL(signIn.getAttribute("href")!, "http://localhost").searchParams.get("returnTo"))
      .toBe("/feed?tab=saved&filter=article");
    expect(mocks.request).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("link", { name: "For you" }));
    expect(await screen.findByText(discovery.title)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Articles" })).toHaveAttribute("aria-current", "true");
    expect(screen.queryByRole("button", { name: "Save to Explore" })).toBeNull();
    expect(mocks.request.mock.calls.every(([, path]) => path.startsWith("/api/feed?"))).toBe(true);
  });

  it("shows a bookmark only after a canonical save is confirmed", async () => {
    mocks.owner = "owner-fixture";
    let library: typeof savedDiscovery[] = [];
    let fail = true;
    mocks.request.mockImplementation(async (method: string, path: string) => {
      if (method === "GET" && path.startsWith("/api/feed?")) {
        // A stale historical interaction must not masquerade as a saved record.
        return Response.json({ items: [{ ...discovery, saved: true }], hasMore: false, nextCursor: null });
      }
      if (method === "GET" && path === "/api/saved-content") return Response.json(library);
      if (method === "POST" && path === "/api/saved-content") {
        if (fail) throw new Error("Connection interrupted");
        library = [savedDiscovery];
        return Response.json(savedDiscovery);
      }
      throw new Error("Unexpected request");
    });
    showExplore("/feed");

    const save = await screen.findByRole("button", { name: "Save to Explore" });
    expect(save).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })));
    expect(screen.getByRole("button", { name: "Save to Explore" })).toHaveAttribute("aria-pressed", "false");

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Save to Explore" }));
    expect(await screen.findByRole("button", { name: "Saved to Explore" })).toHaveAttribute("aria-pressed", "true");
    expect(mocks.request.mock.calls.some(([, path]) => path === "/api/feed/interactions")).toBe(false);
    fireEvent.click(screen.getByRole("link", { name: "Saved" }));
    expect(await screen.findByText(discovery.title)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open source" })).toHaveAttribute("href", discovery.url);
  });

  it("retains filters and search in a DW drill-in and uses general browsing scope for Explore", async () => {
    mocks.request.mockResolvedValue(Response.json({ items: [discovery], hasMore: false, nextCursor: null }));
    showExplore("/feed?tab=explore&filter=article&q=buildings&sort=latest");
    expect(screen.getByRole("searchbox", { name: "Search discoveries" })).toHaveValue("buildings");
    expect(screen.getByRole("combobox", { name: "Sort discoveries" })).toHaveValue("latest");
    const discussion = await screen.findByRole("link", { name: "Explore with DW" });
    expect(mocks.request.mock.calls[0]?.[1]).toContain("scope=browse");
    fireEvent.click(discussion);
    expect(window.location.pathname).toBe("/talk");
    expect(window.history.state.dwJourney.from).toBe("/feed?tab=explore&filter=article&q=buildings&sort=latest");
  });
});
