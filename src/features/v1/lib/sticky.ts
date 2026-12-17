import { generateId } from "./id";
import type { StickyElement } from "../schema/share.schema";
import type { Point } from "../types/element.types";
import type { BoardStore } from "../types/store-types";

export const NOTE_COLORS = ["#ffec99", "#ffc9c9", "#b2f2bb", "#a5d8ff", "#e5dbff"];
export const NOTE_INK = "#1e1e1e";
const NOTE_SIZE = 200;

export function createSticky(
  [x, y]: Point,
  { fontSize, strokeColor, fillColor }: Pick<BoardStore, "fontSize" | "strokeColor" | "fillColor">,
): StickyElement {
  return {
    id: generateId(),
    type: "sticky",
    x: x - NOTE_SIZE / 2,
    y: y - NOTE_SIZE / 2,
    width: NOTE_SIZE,
    height: NOTE_SIZE,
    text: "",
    fontSize,
    color: strokeColor === "var(--primary)" ? NOTE_INK : strokeColor,
    fillColor: fillColor === "transparent" ? NOTE_COLORS[0] : fillColor,
  };
}
