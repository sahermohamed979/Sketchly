import { generateId } from "./id";
import type { StickyElement } from "../schema/share.schema";
import type { Point } from "../types/element.types";
import { useBoardStore } from "../store/board-store";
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

export function commitStickyDraft(action: "save" | "cancel" = "save", wasExisting?: boolean): void {
  const store = useBoardStore.getState();
  const note = store.currentElement;
  if (note?.type !== "sticky") return;

  store.setCurrentElement(null);
  store.setActiveTool("select");
  if (action === "cancel" || !note.text.trim()) return;

  const original = store.elements.find((el) => el.id === note.id);
  if (original?.type === "sticky") {
    if (
      original.text !== note.text ||
      original.color !== note.color ||
      original.fillColor !== note.fillColor ||
      original.fontSize !== note.fontSize
    ) {
      store.updateElement(note.id, {
        text: note.text,
        color: note.color,
        fillColor: note.fillColor,
        fontSize: note.fontSize,
        height: Math.max(original.height, note.height),
      });
    }
  } else if (!wasExisting) {
    store.addElement(note);
  }
  store.setSelectedIds([note.id]);
}
