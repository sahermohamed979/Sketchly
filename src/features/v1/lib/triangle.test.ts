import { describe, expect, it } from "vitest";

import {
  drawingStreamEventSchema,
  elementCreateEventSchema,
} from "@/src/features/v3/realtime/schema/realtime-collaboration.schema";
import { elementSchema } from "../schema/share.schema";
import { getBoundingBox } from "./bounding-box";
import { isPointInElement } from "./hit-test";

const element = {
  type: "triangle",
  id: "sample",
  x: 10,
  y: 20,
  width: 100,
  height: 80,
  fillColor: "green",
  strokeColor: "blue",
  strokeWidth: 2,
} as const;

it("selects the diamond edge without selecting the empty corner", () => {
  const diamond = { ...element, type: "diamond" } as const;
  expect(isPointInElement([60, 60], diamond)).toBe(true);
  expect(isPointInElement([35, 40], diamond, 0)).toBe(true);
  expect(isPointInElement([28, 34], diamond, 0)).toBe(false);
});

describe("triangle", () => {
  it("selects its interior and edges, excluding empty corners", () => {
    expect(getBoundingBox(element)).toEqual({
      x: 10,
      y: 20,
      width: 100,
      height: 80,
    });
    expect(isPointInElement([60, 65], element)).toBe(true);
    expect(isPointInElement([60, 20], element)).toBe(true);
    expect(isPointInElement([10, 20], element)).toBe(false);
  });

  it("retains shape and style through sharing, streaming and committing", () => {
    const event = {
      boardId: crypto.randomUUID(),
      participantId: crypto.randomUUID(),
      operationId: crypto.randomUUID(),
      timestamp: Date.now(),
      element,
    };
    expect(elementSchema.parse(element)).toEqual(element);
    expect(drawingStreamEventSchema.parse(event).element).toEqual(element);
    expect(elementCreateEventSchema.parse(event).element).toEqual(element);
  });
});
