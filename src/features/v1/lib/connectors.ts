import type { ArrowElement, Element, Point } from "../types/element.types";
import { getBoundingBox } from "./bounding-box";
import { isPointInElement } from "./hit-test";

function center(el: Element): Point {
  const b = getBoundingBox(el);
  return [b.x + b.width / 2, b.y + b.height / 2, 0.5];
}

// Follow the ray to the actual outline, including ellipses, triangles and diamonds.
function edge(el: Element, target: Point): Point {
  const [x, y] = center(el);
  const dx = target[0] - x, dy = target[1] - y;
  const { width, height } = getBoundingBox(el);
  const distance = Math.hypot(dx, dy);
  if (!distance || !width || !height) return center(el);
  const u = Math.abs(dx) * 2 / width, v = dy * 2 / height;
  let ratio = Math.max(u, Math.abs(v));
  if (el.type === "circle") ratio = Math.hypot(u, v);
  if (el.type === "diamond") ratio = u + Math.abs(v);
  if (el.type === "triangle") ratio = Math.max(2 * u - v, v);
  const factor = 1 / ratio + 4 / distance;
  return [x + dx * factor, y + dy * factor, 0.5];
}

export function connect(arrow: ArrowElement, elements: Element[]): ArrowElement {
  const target = (point: Point): string | undefined => elements.findLast((el) =>
    "width" in el && el.type !== "image" && isPointInElement(point, el, 12),
  )?.id;
  const startId = target(arrow.points[0]);
  const endId = target(arrow.points[1]);
  if (startId === endId) return arrow;
  return follow({ ...arrow, startId, endId }, new Map(elements.map((el) => [el.id, el])));
}

function follow(arrow: ArrowElement, byId: Map<string, Element>): ArrowElement {
  const start = byId.get(arrow.startId ?? "");
  const end = byId.get(arrow.endId ?? "");
  const [a, b] = arrow.points;
  const from = start ? edge(start, end ? center(end) : b) : a;
  const to = end ? edge(end, start ? center(start) : a) : b;
  if (a[0] === from[0] && a[1] === from[1] && b[0] === to[0] && b[1] === to[1]) return arrow;
  return { ...arrow, points: [from, to] };
}

export function followShapes(elements: Element[]): Element[] {
  if (!elements.some((el) => el.type === "arrow" && (el.startId || el.endId))) return elements;
  const byId = new Map(elements.map((el) => [el.id, el]));
  return elements.map((el) => el.type === "arrow" && (el.startId || el.endId) ? follow(el, byId) : el);
}
