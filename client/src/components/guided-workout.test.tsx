import { it, expect, vi } from "vitest";
import { render, screen, act, fireEvent, cleanup } from "@testing-library/react";
import { RestClock } from "./guided-workout";
it("restarts and clears a rest without recording a set", () => {
  vi.useFakeTimers();
  try {
    render(<RestClock />);
    fireEvent.click(screen.getByText("60s"));
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByText("Rest 30s")).toBeTruthy();
    fireEvent.click(screen.getByText("45s"));
    act(() => vi.advanceTimersByTime(45000));
    expect(screen.getByText("Rest finished")).toBeTruthy();
    fireEvent.click(screen.getByText("Clear"));
    expect(screen.getByText("Rest")).toBeTruthy();
  } finally {
    cleanup();
    vi.useRealTimers();
  }
});
