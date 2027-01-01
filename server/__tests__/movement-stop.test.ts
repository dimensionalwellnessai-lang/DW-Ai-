import { expect, it } from "vitest";
import { isMovementStop } from "@shared/movement-stop";
it.each([
  "DW, this is bothering my knee",
  "My right knee hurts when I do that",
  "I’m feeling dizzy",
  "DW, this hurts",
  "I'm in pain",
  "I feel lightheaded",
  "Stop, dizzy",
  "I can't breathe",
])("recognizes a stop during practice: %s", (phrase) => expect(isMovementStop(phrase)).toBe(true));
it.each(["no pain", "my knee doesn't hurt", "what if it gets sore?", "I want to start"])(
  "leaves other commands alone: %s",
  (phrase) => expect(isMovementStop(phrase)).toBe(false)
);
