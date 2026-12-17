import type { Element, Point } from "../v1/types/element.types";
import { INKS } from "./trail";

export type Piece = "sun" | "tent";
export type Position = { x: number; y: number };
export type DemoTool = "pen" | "triangle" | "circle" | "rectangle";
export type Scene = {
  example: boolean;
  sun: Position;
  tent: Position;
  lines: Element[];
};

export const INITIAL_SCENE: Scene = {
  example: true, sun: { x: 0, y: 0 }, tent: { x: 0, y: 0 }, lines: [],
};

export function makeStroke(tool: DemoTool, points: Point[], color: number, id: string): Element {
  const strokeColor = INKS[color];
  if (tool === "pen") {
    return { id, type: "freehand", points: [...points], color: strokeColor, size: 5 };
  }
  const [x, y] = points[0];
  const [a, b] = points[points.length - 1];
  return {
    id, type: tool, x: Math.min(x, a), y: Math.min(y, b),
    width: Math.abs(a - x), height: Math.abs(b - y), strokeWidth: 3,
    strokeColor, fillColor: "transparent",
  };
}
