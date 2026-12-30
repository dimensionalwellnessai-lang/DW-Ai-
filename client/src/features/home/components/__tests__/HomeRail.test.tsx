import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { HomeRail } from "../HomeRail";

function cards(firstCardPreference?: string) {
  return <HomeRail title="For you, from DW" testId="carousel-fixture" single firstCardPreference={firstCardPreference}>
    <a href="/talk">Continue the saved activity</a>
    <a href="/calendar?selected=fictional">Open the exact event</a>
    <a href="/recovery">Choose a recovery practice</a>
  </HomeRail>;
}

it("keeps exactly one card actionable and supports arrows, Home and End", () => {
  const { rerender } = render(cards());
  const track = screen.getByRole("group", { name: "For you, from DW cards" });
  expect(screen.getByRole("link", { name: "Continue the saved activity" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Open the exact event" })).toBeNull();

  fireEvent.keyDown(track, { key: "ArrowRight" });
  expect(screen.getByRole("status")).toHaveTextContent("Card 2 of 3");
  expect(screen.getByRole("link", { name: "Open the exact event" })).toHaveAttribute("href", "/calendar?selected=fictional");

  fireEvent.keyDown(track, { key: "End" });
  expect(screen.getByRole("status")).toHaveTextContent("Card 3 of 3");
  expect(screen.getByRole("button", { name: "Next card: For you, from DW" })).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(screen.getByRole("button", { name: "Previous card: For you, from DW" }));
  expect(screen.getByRole("status")).toHaveTextContent("Card 2 of 3");

  fireEvent.keyDown(track, { key: "Home" });
  expect(screen.getByRole("status")).toHaveTextContent("Card 1 of 3");
  fireEvent.keyDown(track, { key: "End" });
  rerender(cards("transition"));
  expect(screen.getByRole("status")).toHaveTextContent("Card 1 of 3");
});
