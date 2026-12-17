import { describe, expect, it } from "vitest";

import {
  drawingStreamEventSchema,
  elementCreateEventSchema,
  elementUpdateEventSchema,
} from "@/src/features/v3/realtime/schema/realtime-collaboration.schema";
import { shareDataSchema } from "../schema/share.schema";
import { getBoundingBox } from "./bounding-box";
import { isPointInElement } from "./hit-test";
import { createSticky, NOTE_COLORS } from "./sticky";

describe("sticky notes", () => {
  const note = createSticky([200, 300, 0.5], {
    fillColor: "transparent",
    strokeColor: "var(--primary)",
    fontSize: 20,
  });

  it("starts centered with opaque paper and a selectable surface", () => {
    expect(note.fillColor).toBe(NOTE_COLORS[0]);
    expect(getBoundingBox(note)).toEqual({ x: 100, y: 200, width: 200, height: 200 });
    expect(isPointInElement([101, 201], note)).toBe(true);
    expect(isPointInElement([80, 180], note)).toBe(false);
  });

  it("keeps multiline text and colors through sharing and live edits", () => {
    const element = { ...note, text: "فكرة\nSketchly", fillColor: NOTE_COLORS[2] };
    const event = {
      operationId: crypto.randomUUID(),
      participantId: crypto.randomUUID(),
      boardId: crypto.randomUUID(),
      timestamp: Date.now(),
      element,
    };
    expect(shareDataSchema.parse([element])).toEqual([element]);
    expect(drawingStreamEventSchema.parse(event).element).toEqual(element);
    expect(elementCreateEventSchema.parse(event).element).toEqual(element);
    expect(elementUpdateEventSchema.parse(event).element).toEqual(element);
  });
});
