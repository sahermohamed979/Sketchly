"use client";

import { useEffect, useRef } from "react";
import { useBoardStore } from "../store/board-store";
import { getBoundingBox } from "../lib/bounding-box";

export type ResizeState = {
  id: string;
  handle: number;
  startX: number;
  startY: number;
  startElementX: number;
  startElementY: number;
  startWidth: number;
  startHeight: number;
};

export interface SelectionResizeRefs {
  resizeRef: { current: ResizeState | null };
  rafIdRef: { current: number | null };
  pendingEventRef: { current: { clientX: number; clientY: number } | null };
}

/** Cancels pending resize rAF, clears drag refs, and resumes temporal history */
export function cleanupSelectionResize(
  refs: SelectionResizeRefs,
  cancelFrame: (id: number) => void = (id) => cancelAnimationFrame(id),
): void {
  if (refs.rafIdRef.current !== null) {
    cancelFrame(refs.rafIdRef.current);
    refs.rafIdRef.current = null;
  }

  refs.pendingEventRef.current = null;

  if (refs.resizeRef.current !== null) {
    useBoardStore.temporal.getState().resume();
    refs.resizeRef.current = null;
  }
}

export function SelectionOverlay({
  getScale = () => 1,
}: {
  getScale?: () => number;
}) {
  const resizeCursors = [
    "cursor-nwse-resize",
    "cursor-ns-resize",
    "cursor-nesw-resize",
    "cursor-ew-resize",
    "cursor-nwse-resize",
    "cursor-ns-resize",
    "cursor-nesw-resize",
    "cursor-ew-resize",
  ];
  const activeTool = useBoardStore((s) => s.activeTool);
  const editingNote = useBoardStore((s) => s.currentElement?.type === "sticky");
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const elements = useBoardStore((s) => s.elements);
  const updateElement = useBoardStore((s) => s.updateElement);

  const resizeRef = useRef<ResizeState | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingEventRef = useRef<{ clientX: number; clientY: number } | null>(
    null,
  );

  // Cleanup pending resize animation frame and resume history if tool switches or selection clears
  useEffect(() => {
    if (activeTool !== "select" || selectedIds.length === 0) {
      cleanupSelectionResize({ resizeRef, rafIdRef, pendingEventRef });
    }
  }, [activeTool, selectedIds.length]);

  // Cleanup pending resize animation frame and resume history on unmount
  useEffect(() => {
    return () => {
      cleanupSelectionResize({ resizeRef, rafIdRef, pendingEventRef });
    };
  }, []);

  if (editingNote || activeTool !== "select" || selectedIds.length === 0) return null;

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));

  if (selectedElements.length === 0) return null;

  const handlePointerDown = (
    e: React.PointerEvent<SVGRectElement>,
    el: (typeof selectedElements)[number],
    handle: number,
  ) => {
    e.stopPropagation();

    if (
      el.type !== "rectangle" &&
      el.type !== "circle" &&
      el.type !== "triangle" &&
      el.type !== "diamond" &&
      el.type !== "sticky" &&
      el.type !== "image"
    ) {
      return;
    }

    useBoardStore.temporal.getState().pause();

    resizeRef.current = {
      id: el.id,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startElementX: el.x,
      startElementY: el.y,
      startWidth: el.width,
      startHeight: el.height,
    };

    if (e.currentTarget.isConnected && e.buttons !== 0) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may have become inactive between the checks and capture.
      }
    }
  };

  const processResize = (clientX: number, clientY: number) => {
    const resize = resizeRef.current;
    if (!resize) return;

    const scale = getScale() || 1;
    const dx = (clientX - resize.startX) / scale;
    const dy = (clientY - resize.startY) / scale;

    let x = resize.startElementX;
    let y = resize.startElementY;

    let width = resize.startWidth;
    let height = resize.startHeight;

    // LEFT
    if (resize.handle === 0 || resize.handle === 6 || resize.handle === 7) {
      x = resize.startElementX + dx;
      width = resize.startWidth - dx;
    }

    // RIGHT
    if (resize.handle === 2 || resize.handle === 3 || resize.handle === 4) {
      width = resize.startWidth + dx;
    }

    // TOP
    if (resize.handle === 0 || resize.handle === 1 || resize.handle === 2) {
      y = resize.startElementY + dy;
      height = resize.startHeight - dy;
    }

    // BOTTOM
    if (resize.handle === 4 || resize.handle === 5 || resize.handle === 6) {
      height = resize.startHeight + dy;
    }

    const minSize = selectedElements.some((el) => el.id === resize.id && el.type === "sticky") ? 96 : 5;

    if (width < minSize) {
      width = minSize;
      if ([0, 6, 7].includes(resize.handle)) x = resize.startElementX + resize.startWidth - minSize;
    }

    if (height < minSize) {
      height = minSize;
      if ([0, 1, 2].includes(resize.handle)) y = resize.startElementY + resize.startHeight - minSize;
    }

    updateElement(resize.id, {
      x,
      y,
      width,
      height,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!resizeRef.current) return;
    pendingEventRef.current = { clientX: e.clientX, clientY: e.clientY };

    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (!pendingEventRef.current || !resizeRef.current) return;
        processResize(
          pendingEventRef.current.clientX,
          pendingEventRef.current.clientY,
        );
      });
    }
  };

  const handlePointerCancel = (): void => {
    cleanupSelectionResize({ resizeRef, rafIdRef, pendingEventRef });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGRectElement>) => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (pendingEventRef.current && resizeRef.current) {
      processResize(
        pendingEventRef.current.clientX,
        pendingEventRef.current.clientY,
      );
      pendingEventRef.current = null;
    }

    resizeRef.current = null;
    useBoardStore.temporal.getState().resume();

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
  };

  return (
    <g className="pointer-events-none" onPointerCancel={handlePointerCancel}>
      {selectedElements.map((el) => {
        const box = getBoundingBox(el);

        const padding = 6;

        const x = box.x - padding;
        const y = box.y - padding;

        const width = box.width + padding * 2;
        const height = box.height + padding * 2;

        const handleSize = 7;
        const half = handleSize / 2;

        const handles = [
          { x, y },
          { x: x + width / 2, y },
          { x: x + width, y },
          { x: x + width, y: y + height / 2 },
          { x: x + width, y: y + height },
          { x: x + width / 2, y: y + height },
          { x, y: y + height },
          { x, y: y + height / 2 },
        ];

        return (
          <g key={`selection-${el.id}`}>
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              fill="none"
              stroke="#3b82f6"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              pointerEvents="none"
            />

            {handles.map((h, i) => (
              <rect
                visibility={"width" in el ? "visible" : "hidden"}
                key={i}
                x={h.x - half}
                y={h.y - half}
                width={handleSize}
                height={handleSize}
                fill="#ffffff"
                stroke="#3b82f6"
                strokeWidth={1.5}
                rx={1}
                pointerEvents={"width" in el ? "all" : "none"}
                className={resizeCursors[i]}
                onPointerDown={(e) => handlePointerDown(e, el, i)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
