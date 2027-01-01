import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WearableManager } from "./wearable-manager";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "test-owner" } }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: request }));

describe("Settings wearable devices", () => {
  it("shows the real connection path and identifies unverified history", async () => {
    request.mockImplementation(async (_method: string, path: string) => path === "/api/wearables/devices"
      ? Response.json([{ id: "watch-1", deviceType: "smartwatch", deviceName: "My watch", isActive: true }])
      : Response.json({ data: [{ id: "legacy-1", timestamp: "2027-01-01T15:00:00Z", heartRate: 70 }] }));
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><WearableManager /></QueryClientProvider>);

    expect(await screen.findByText("My watch")).toBeTruthy();
    expect(await screen.findByText("Unverified source")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open wearable connections and imports" })).toHaveAttribute("href", "/wearable-manager");
    expect(screen.getAllByRole("button").map(button => button.textContent?.trim())).toEqual(["Add Device"]);
    expect(request.mock.calls.every(([method]) => method === "GET")).toBe(true);
  });
});
