import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { defaultLearningPreferences } from "@shared/learning-preferences";
import { LearningGuideSteps } from "./learning-guide-steps";
import { SupportResetOffer } from "./support-reset-offer";

const useLearningPreferences = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-learning-preferences", () => ({ useLearningPreferences }));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("keeps the chosen step and shows additional context only on detailed guides", () => {
  useLearningPreferences.mockReturnValue({
    preferences: { ...defaultLearningPreferences, pace: "one-step", depth: "detailed" },
  });
  render(<LearningGuideSteps steps={["Notice the first detail.", "Compare it with the next detail."]} detail="Write what changed." />);
  expect(screen.getByRole("status")).toHaveTextContent("Step 1 of 2");
  expect(screen.queryByText("Compare it with the next detail.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next step" }));
  expect(screen.getByRole("status")).toHaveTextContent("Step 2 of 2");
  expect(screen.getByText("Write what changed.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Next step" })).toBeDisabled();
});

it("leaves the written guide available when the device has no local audio voice", () => {
  useLearningPreferences.mockReturnValue({ preferences: { ...defaultLearningPreferences, format: "listen" } });
  const speak = vi.fn();
  vi.stubGlobal("speechSynthesis", { getVoices: () => [{ localService: false, lang: "en-US" }], speak });
  render(<LearningGuideSteps steps={["Read the label aloud to yourself."]} />);
  fireEvent.click(screen.getByRole("button", { name: "Listen on this device" }));
  expect(screen.getByRole("status")).toHaveTextContent("On-device audio isn’t available");
  expect(screen.getByText("Read the label aloud to yourself.")).toBeVisible();
  expect(speak).not.toHaveBeenCalled();
});

it("offers a companion reset only with permission, then respects its dismissal per account", () => {
  useLearningPreferences.mockReturnValue({ preferences: defaultLearningPreferences });
  const { rerender, unmount } = render(<SupportResetOffer ownerId="owner-a" allowed={false} />);
  expect(screen.queryByText("Would you like a brief reset?")).not.toBeInTheDocument();
  rerender(<SupportResetOffer ownerId="owner-a" allowed />);
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  unmount();
  render(<SupportResetOffer ownerId="owner-a" allowed />);
  expect(screen.queryByText("Would you like a brief reset?")).not.toBeInTheDocument();
  render(<SupportResetOffer ownerId="owner-b" allowed />);
  fireEvent.click(screen.getByRole("button", { name: "Open a brief reset" }));
  expect(screen.getByRole("heading", { name: "Take a moment" })).toHaveFocus();
});
