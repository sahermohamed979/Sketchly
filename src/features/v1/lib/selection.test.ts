import { expect, it } from "vitest";

import { elementSchema } from "../schema/share.schema";
import type { ArrowElement, RectangleElement } from "../types/element.types";
import { connect, followShapes } from "./connectors";
import { copies, enclosingBox, insideBox, offsetElement } from "./selection";

const a: RectangleElement = {
  id: "a", type: "rectangle", x: 0, y: 0, width: 100, height: 100,
  strokeColor: "black", strokeWidth: 2,
};
const b = { ...a, x: 300, id: "b" };
const arrow: ArrowElement = {
  id: "connector", type: "arrow", points: [[50, 50, 0.5], [350, 50, 0.5]],
  strokeColor: "black", strokeWidth: 2,
};

it("includes the whole group when a marquee contains a member", () => {
  const items = [a, b].map((el) => ({ ...el, groupId: "pair" }));
  expect(insideBox(items, { x: 0, y: 0, width: 100, height: 100 })).toEqual(["a", "b"]);
  expect(enclosingBox(items)).toEqual({ x: 0, y: 0, width: 400, height: 100 });
});

it("keeps an arrow on the boundaries after moving a shape", () => {
  const bound = connect(arrow, [a, b]);
  expect(bound.points).toEqual([[104, 50, 0.5], [296, 50, 0.5]]);
  const moved = followShapes([{ ...a, x: 50 }, b, bound]);
  expect(moved[2]).toMatchObject({ points: [[154, 50, 0.5], [296, 50, 0.5]] });
  expect(elementSchema.parse(bound)).toMatchObject({ startId: a.id, endId: b.id });
});

it("remaps groups and arrows when duplicating and detaches standalone copies", () => {
  const bound = connect(arrow, [a, b]);
  const [first, second, line] = copies([a, b, bound].map((el) => ({ ...el, groupId: "old" })));
  expect(first.groupId).not.toBe("old");
  expect(second.groupId).toBe(first.groupId);
  expect(line).toMatchObject({ startId: first.id, endId: second.id });
  expect(copies([bound])[0]).toMatchObject({ startId: null, endId: null });
  expect(offsetElement(arrow, 2, 3)).toEqual({ points: [[52, 53, 0.5], [352, 53, 0.5]] });
});
