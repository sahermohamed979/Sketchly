import type { Element, Point } from "../types/element.types";
import { getBoundingBox, type BoundingBox } from "./bounding-box";
import { generateId } from "./id";

export function enclosingBox(elements: Element[]): BoundingBox | null {
  if (!elements.length) return null;
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  for (const el of elements) {
    const box = getBoundingBox(el);
    x = Math.min(x, box.x);
    y = Math.min(y, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { x, y, width: right - x, height: bottom - y };
}

export function members(elements: Element[], ids: string[]): string[] {
  const selected = new Set(ids);
  const groups = new Set(elements.filter((el) => selected.has(el.id) && el.groupId).map((el) => el.groupId));
  return elements.filter((el) => selected.has(el.id) || groups.has(el.groupId)).map((el) => el.id);
}

export function insideBox(elements: Element[], box: BoundingBox): string[] {
  const inside = elements.filter((el) => {
    const b = getBoundingBox(el);
    return b.x >= box.x && b.y >= box.y &&
      b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height;
  });
  return members(elements, inside.map((el) => el.id));
}

export function offsetElement(el: Element, dx: number, dy: number): Partial<Element> {
  const shift = ([x, y, pressure]: Point): Point => [x + dx, y + dy, pressure];
  switch (el.type) {
    case "hand": return {};
    case "freehand": return { points: el.points.map(shift) };
    case "arrow": return { points: [shift(el.points[0]), shift(el.points[1])] };
    case "straightLine": return { x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy };
    default: return { x: el.x + dx, y: el.y + dy };
  }
}

export function copies(elements: Element[], distance = 24): Element[] {
  const ids = new Map(elements.map((el) => [el.id, generateId()]));
  const groups = new Map<string, string>();
  return elements.map((el) => {
    if (el.groupId && !groups.has(el.groupId)) groups.set(el.groupId, generateId());
    const copy = { ...el, ...offsetElement(el, distance, distance), id: ids.get(el.id)! } as Element;
    if (copy.groupId) copy.groupId = groups.get(copy.groupId);
    if (copy.type === "arrow") {
      copy.startId = ids.get(copy.startId ?? "") ?? null;
      copy.endId = ids.get(copy.endId ?? "") ?? null;
    }
    return copy;
  });
}
