import { expect, it } from "vitest";

import { zoomAt } from "./use-canvas-transform";

it("keeps the same canvas point under the cursor after panning and zooming", () => {
  const start = { x: 90, y: -40, scale: 2 };
  for (const scale of [0.01, 0.5, 3, 100]) {
    const next = zoomAt(start, scale, 350, 200);
    expect((350 - next.x) / next.scale).toBeCloseTo(130);
    expect((200 - next.y) / next.scale).toBeCloseTo(120);
    expect(next.scale).toBeGreaterThanOrEqual(0.1);
    expect(next.scale).toBeLessThanOrEqual(10);
  }
});
