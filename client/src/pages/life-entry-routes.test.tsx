// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DimensionOverviewPage from "./dimension-overview";
import LifeSystemDocumentPage from "./life-system-document";
import MyProgressPage from "./my-progress";
import PlanDetailPage from "./plan-detail";
import SwitchTrainingPage from "./switch-training";

const fixtures = vi.hoisted(() => ({ owner: null as string | null, request: vi.fn() }));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: fixtures.owner ? { id: fixtures.owner } : null, hasKnownSession: true }),
}));
vi.mock("@/lib/queryClient", async () => {
  const { QueryClient } = await import("@tanstack/react-query");
  return { apiRequest: fixtures.request, queryClient: new QueryClient() };
});
vi.mock("@/components/page-header", () => ({
  PageHeader: ({ title, backPath, backLabel }: { title: string; backPath?: string; backLabel?: string }) => (
    <header><h1>{title}</h1>{backPath && <a href={backPath}>{backLabel}</a>}</header>
  ),
}));

function visit(path: string, Component: React.ComponentType) {
  window.history.replaceState({}, "", path);
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Component /></QueryClientProvider>);
}

describe("Life System Document routes", () => {
  beforeEach(() => {
    fixtures.owner = null;
    fixtures.request.mockReset();
  });

  it("returns guests to the source view and makes no private read or write", () => {
    visit("/life-system/document?from=library", LifeSystemDocumentPage);
    expect(screen.getByRole("heading", { name: "Life System Document" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/my-life?view=library");
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(new URL(signIn.getAttribute("href")!, window.location.origin).searchParams.get("returnTo"))
      .toBe("/life-system/document?from=library");
    expect(fixtures.request).not.toHaveBeenCalled();
  });

  it("recovers from a read error, generates only on request and keeps export actions after a regeneration error", async () => {
    fixtures.owner = "fictional-owner";
    fixtures.request.mockRejectedValueOnce(new Error("offline"));
    visit("/life-system/document?from=identity", LifeSystemDocumentPage);
    expect(screen.getByRole("heading", { name: "Life System Document" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to My Identity" })).toHaveAttribute("href", "/my-life?view=areas&area=identity");
    expect(await screen.findByRole("heading", { name: "Your document couldn’t load" })).toBeInTheDocument();
    expect(fixtures.request).toHaveBeenCalledTimes(1);

    fixtures.request.mockResolvedValueOnce(Response.json({ document: null }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    const generate = await screen.findByRole("button", { name: "Generate document" });
    expect(fixtures.request.mock.calls.every(([method]) => method === "GET")).toBe(true);

    fixtures.request.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(generate);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t save your document");
    fixtures.request.mockResolvedValueOnce(Response.json({ document: {
      id: "fictional-document", content: { title: "Morgan’s Life System", generatedAt: "2026-11-17T10:00:00Z" },
    } }));
    fireEvent.click(screen.getByRole("button", { name: "Try generating again" }));
    expect(await screen.findByRole("heading", { name: "Morgan’s Life System" })).toBeInTheDocument();
    expect(fixtures.request).toHaveBeenLastCalledWith("POST", "/api/life-system/document/generate", {});

    fixtures.request.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("last saved version"));
    expect(screen.getByRole("heading", { name: "Morgan’s Life System" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print / PDF" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();
  });
});

describe("Dimension and switch routes", () => {
  it("provides a named recovery action when a dimension bookmark is stale", () => {
    visit("/dimension/review-unavailable", DimensionOverviewPage);
    expect(screen.getByRole("heading", { name: "Life dimension unavailable" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Life areas" })).toHaveAttribute("href", "/my-life?view=areas");
  });

  it("rejects a switch id inherited from the object prototype", () => {
    visit("/switch/constructor", SwitchTrainingPage);
    expect(screen.getByRole("heading", { name: "Switch unavailable" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open My Progress" })).toHaveAttribute("href", "/profile/progress");
  });

  it("keeps a valid switch and points Back to the progress view that opened it", () => {
    visit("/switch/mind?from=progress", SwitchTrainingPage);
    expect(screen.getByRole("heading", { name: "Mind" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to My Progress" })).toHaveAttribute("href", "/profile/progress");
    expect(screen.getByRole("button", { name: "Check in with DW" })).toBeInTheDocument();
  });
});

describe("Progress recommendations", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("opens the recommended real switch and preserves progress as its return view", async () => {
    fixtures.owner = "fictional-owner";
    vi.stubGlobal("fetch", vi.fn(async (path: string) => path === "/api/recommendation/today" ? Response.json({
      title: "Time Switch (10 min)", reasonLine: "Try a shorter plan today.",
      recommendedSwitchId: "time", alternativeSwitchId: "mind",
    }) : Response.json({}, { status: 503 })));
    visit("/profile/progress", MyProgressPage);
    expect(await screen.findByRole("link", { name: "Open switch training" })).toHaveAttribute("href", "/switch/time?from=progress");
    expect(screen.getByRole("link", { name: "Try Mind instead" })).toHaveAttribute("href", "/switch/mind?from=progress");
    expect(screen.queryByRole("button", { name: "Save for Later" })).not.toBeInTheDocument();
  });
});

it("opens the Milestones tab for a specific saved milestone", async () => {
  fixtures.owner = "fictional-owner";
  const selected = { id: "saved-milestone", title: "Practice the opening", doneAt: null, dueDate: null };
  fixtures.request.mockResolvedValue(Response.json({ id: "saved-plan", name: "Learn a routine" }));
  const queryClient = new QueryClient({ defaultOptions: { queries: {
    queryFn: async ({ queryKey }) => queryKey.at(-1) === "milestones" ? [selected] : [], retry: false,
  } } });
  window.history.replaceState({}, "", "/plans/saved-plan?view=milestones&milestone=saved-milestone");
  const scrollIntoView = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    render(<QueryClientProvider client={queryClient}><PlanDetailPage /></QueryClientProvider>);
    const milestonesTab = await screen.findByRole("tab", { name: "Milestones" });
    expect(milestonesTab).toHaveAttribute("aria-selected", "true");
    await waitFor(() => {
      expect(screen.getAllByTestId("milestone-saved-milestone").some(row => row.tabIndex === -1)).toBe(true);
    });
  } finally {
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
  }
});
