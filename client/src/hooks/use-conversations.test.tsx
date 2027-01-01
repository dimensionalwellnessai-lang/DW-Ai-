// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useConversations } from "./use-conversations";

const guest = vi.hoisted(() => ({
  id: "guest-chat",
  messages: [{ role: "user", content: "Fictional guest conversation" }],
}));

vi.mock("@/lib/guest-storage", () => ({
  getActiveConversation: () => guest,
  getAllConversations: () => [guest],
  getConversationsByCategory: () => ({ general: [guest] }),
}));

function wrapper(queryFn: () => Promise<unknown[]>) {
  const client = new QueryClient({ defaultOptions: { queries: { queryFn, retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("conversation scope for Support", () => {
  it("reads device conversation history only during a confirmed guest session", async () => {
    const query = vi.fn().mockResolvedValue([]);
    const { result, rerender } = renderHook(
      (userId: string | null | undefined) => useConversations({ userId }),
      { initialProps: undefined, wrapper: wrapper(query) },
    );

    expect(result.current.activeConversation).toBeNull();
    expect(result.current.conversations).toEqual([]);
    expect(query).not.toHaveBeenCalled();

    rerender(null);
    expect(result.current.activeConversation?.id).toBe("guest-chat");
    expect(result.current.conversations).toEqual([guest]);

    rerender("fictional-owner");
    expect(result.current.activeConversation).toBeNull();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(query).toHaveBeenCalledTimes(1);
    expect(result.current.activeConversation).toBeNull();
    expect(result.current.conversations).toEqual([]);
  });

  it("does not attach cached conversation records from a different account", async () => {
    const ownerAConversation = { id: "account-chat-a", userId: "owner-a", category: "general", messages: [] };
    const { result, rerender } = renderHook(
      (userId: string) => useConversations({ userId }),
      { initialProps: "owner-a", wrapper: wrapper(async () => [ownerAConversation]) },
    );

    await waitFor(() => expect(result.current.activeConversation?.id).toBe("account-chat-a"));
    rerender("owner-b");
    expect(result.current.activeConversation).toBeNull();
    expect(result.current.conversations).toEqual([]);
  });
});
