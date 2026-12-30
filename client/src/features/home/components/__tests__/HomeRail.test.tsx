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

const recommendations = {
  resume: { href: "/talk", label: "Continue the saved activity" },
  event: { href: "/calendar?selected=fictional", label: "Open the exact event" },
  recovery: { href: "/recovery", label: "Choose a recovery practice" },
};
type Recommendation = keyof typeof recommendations;

function rankedCards(order: Recommendation[], testId: string) {
  return <HomeRail title="For you, from DW" testId={testId} single>
    {order.map(id => <a key={id} href={recommendations[id].href}>{recommendations[id].label}</a>)}
  </HomeRail>;
}

it("keeps the exact focused action across ranking changes and transfers focus if it disappears", () => {
  const { rerender } = render(rankedCards(["resume", "event", "recovery"], "ranking-focus"));
  const track = screen.getByRole("group", { name: "For you, from DW cards" });
  fireEvent.keyDown(track, { key: "ArrowRight" });
  const exactEvent = screen.getByRole("link", { name: "Open the exact event" });
  exactEvent.focus();
  expect(exactEvent).toHaveFocus();

  rerender(rankedCards(["event", "recovery", "resume"], "ranking-focus"));
  expect(screen.getByRole("status")).toHaveTextContent("Card 1 of 3");
  expect(screen.getByRole("link", { name: "Open the exact event" })).toBe(exactEvent);
  expect(exactEvent).toHaveFocus();

  rerender(rankedCards(["recovery", "resume"], "ranking-focus"));
  expect(screen.getByRole("link", { name: "Choose a recovery practice" })).toBeVisible();
  expect(track).toHaveFocus();
});

it("retains a viewed card without moving focus away from another Home control", () => {
  const view = (order: Recommendation[]) => <><input aria-label="Ask DW" />{rankedCards(order, "ranking-view")}</>;
  const { rerender } = render(view(["resume", "event", "recovery"]));
  const composer = screen.getByRole("textbox", { name: "Ask DW" });
  composer.focus();

  rerender(view(["event", "recovery", "resume"]));
  expect(screen.getByRole("status")).toHaveTextContent("Card 3 of 3");
  expect(screen.getByRole("link", { name: "Continue the saved activity" })).toBeVisible();
  expect(composer).toHaveFocus();
});
