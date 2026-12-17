import { useBoardStore } from "../store/board-store";
import type { Element } from "../types/element.types";
import { generateId } from "./id";
import { copies, enclosingBox, offsetElement } from "./selection";
import { getBoundingBox } from "./bounding-box";

export type BoardAction = "duplicate" | "group" | "ungroup" | "delete" | "alignLeft" | "alignTop" | "alignCenter" | "alignMiddle";

export function insertElements(items: Element[]): void {
  if (!items.length) return;
  const store = useBoardStore.getState();
  store.setElements([...store.elements, ...items]);
  store.setActiveTool("select");
  store.setSelectedIds(items.map((item) => item.id));
}

export function selection(): Element[] {
  const { elements, selectedIds } = useBoardStore.getState();
  const ids = new Set(selectedIds);
  return elements.filter((el) => ids.has(el.id));
}

export function nudge(dx: number, dy: number): void {
  const items = selection();
  if (!items.length) return;
  useBoardStore.getState().updateMultipleElements(items.map((el) => ({
    id: el.id, partial: offsetElement(el, dx, dy),
  })));
}

export function runAction(action: BoardAction): void {
  const store = useBoardStore.getState();
  const items = selection();
  const bounds = enclosingBox(items);
  if (!bounds) return;
  if (action === "duplicate") return insertElements(copies(items));
  if (action === "delete") return store.deleteElements(store.selectedIds);
  if (action === "group" && items.length < 2) return;

  if (action === "group" || action === "ungroup") {
    const groupId = action === "group" ? generateId() : null;
    store.updateMultipleElements(items.map(({ id }) => ({ id, partial: { groupId } })));
    return;
  }

  store.updateMultipleElements(items.map((el) => {
    const box = getBoundingBox(el);
    const left = bounds.x - box.x;
    const top = bounds.y - box.y;
    const dx = action === "alignLeft" ? left : action === "alignCenter" ? left + (bounds.width - box.width) / 2 : 0;
    const dy = action === "alignTop" ? top : action === "alignMiddle" ? top + (bounds.height - box.height) / 2 : 0;
    return { id: el.id, partial: offsetElement(el, dx, dy) };
  }));
}
