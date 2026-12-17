"use client";

import { useRef } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import type { Element } from "../types/element.types";
import { insertElements, nudge, runAction, selection } from "../lib/board-actions";
import { copies } from "../lib/selection";
import { useBoardStore } from "../store/board-store";

export function useKeyboardShortcuts() {
  const setActiveTool = useBoardStore((s) => s.setActiveTool);
  const activeTool = useBoardStore((s) => s.activeTool);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const deleteElements = useBoardStore((s) => s.deleteElements);
  const setSelectedIds = useBoardStore((s) => s.setSelectedIds);

  const clipboard = useRef<Element[]>([]);
  const pasteCount = useRef(0);
  const hotkeyOptions = {
    preventDefault: true, enableOnFormTags: false,
    enabled: () => !document.querySelector('[role="dialog"]'),
  };

  useHotkeys("n", () => setActiveTool("sticky"), hotkeyOptions);

  useHotkeys(
    "v",
    () => activeTool !== "text" && setActiveTool("select"),
    hotkeyOptions,
  );
  useHotkeys(
    "p",
    () => activeTool !== "text" && setActiveTool("pen"),
    hotkeyOptions,
  );
  useHotkeys(
    "r",
    () => activeTool !== "text" && setActiveTool("rectangle"),
    hotkeyOptions,
  );
  useHotkeys(
    "o",
    () => activeTool !== "text" && setActiveTool("circle"),
    hotkeyOptions,
  );
  useHotkeys(
    "a",
    () => activeTool !== "text" && setActiveTool("arrow"),
    hotkeyOptions,
  );
  useHotkeys("t", () => setActiveTool("text"), hotkeyOptions); // ← دي نفسها بتفعّل أداة الكتابة، مش لازم شرط
  useHotkeys(
    "e",
    () => activeTool !== "text" && setActiveTool("eraser"),
    hotkeyOptions,
  );

  useHotkeys("h", () => setActiveTool("hand"), hotkeyOptions);
  useHotkeys("k", () => setActiveTool("laser"), hotkeyOptions);
  useHotkeys("d", () => setActiveTool("diamond"), hotkeyOptions);
  useHotkeys("l", () => setActiveTool("straightLine"), hotkeyOptions);
  useHotkeys("escape", () => {
    setActiveTool("select");
    setSelectedIds([]);
  }, hotkeyOptions);
  useHotkeys("enter", () => {
    const store = useBoardStore.getState();
    if (store.activeTool !== "select" || store.currentElement || store.selectedIds.length !== 1) return;
    const note = store.elements.find((el) => el.id === store.selectedIds[0]);
    if (note?.type === "sticky") store.setCurrentElement({ ...note });
  }, hotkeyOptions);
  useHotkeys(["ctrl+d", "meta+d"], () => runAction("duplicate"), hotkeyOptions);
  useHotkeys(["ctrl+g", "meta+g"], () => runAction("group"), hotkeyOptions);
  useHotkeys(["ctrl+shift+g", "meta+shift+g"], () => runAction("ungroup"), hotkeyOptions);
  useHotkeys(["ctrl+c", "meta+c", "ctrl+x", "meta+x"], (event) => {
    const items = selection();
    if (!items.length) return;
    clipboard.current = items;
    pasteCount.current = 0;
    if (event.code === "KeyX") runAction("delete");
  }, hotkeyOptions);
  useHotkeys(["ctrl+v", "meta+v"], () => {
    insertElements(copies(clipboard.current, 24 * ++pasteCount.current));
  }, hotkeyOptions);
  const directions = ["left", "right", "up", "down"];
  useHotkeys([...directions, ...directions.map((key) => "shift+" + key)], (e) => {
    const step = e.shiftKey ? 10 : 1;
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
    const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
    nudge(dx, dy);
  }, hotkeyOptions);

  // Delete selected elements
  useHotkeys(
    ["delete", "backspace"],
    () => {
      if (selectedIds.length > 0) {
        deleteElements(selectedIds);
      }
    },
    hotkeyOptions,
    [selectedIds, deleteElements],
  );

  // Select all elements
  useHotkeys(
    ["ctrl+a", "meta+a"],
    (e) => {
      e.preventDefault();
      const allIds = useBoardStore.getState().elements.map((el) => el.id);
      setActiveTool("select");
      setSelectedIds(allIds);
    },
    hotkeyOptions,
    [setSelectedIds],
  );

  // Undo / Redo
  useHotkeys(
    ["ctrl+z", "meta+z"],
    () => useBoardStore.temporal.getState().undo(),
    hotkeyOptions,
  );
  useHotkeys(
    ["ctrl+y", "meta+y", "ctrl+shift+z", "meta+shift+z"],
    () => useBoardStore.temporal.getState().redo(),
    hotkeyOptions,
  );
}
