"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBoardStore } from "../store/board-store";
import type { BoundingBox } from "../lib/bounding-box";
import { connect, followShapes } from "../lib/connectors";
import { insideBox, members, offsetElement } from "../lib/selection";
import { generateId } from "../lib/id";
import { commitStickyDraft, createSticky } from "../lib/sticky";
import { isPointInElement } from "../lib/hit-test";
import type { Element, Point } from "../types/element.types";

export interface DragOffset {
  id: string;
  initialElement: Element;
}

export interface PointerInteractionRefs {
  isPointerDownRef: { current: boolean };
  rafIdRef: { current: number | null };
  pendingPointRef: { current: Point | null };
  startPointRef: { current: Point | null };
  freehandPointsRef: { current: Point[] };
  dragOffsetsRef: { current: DragOffset[] };
  dragOriginRef: { current: [number, number] | null };
}

/** Cancels pending pointer rAF, clears active interaction refs, and resumes temporal history */
export function cleanupPointerInteraction(
  refs: PointerInteractionRefs,
  cancelFrame: (id: number) => void = (id) => cancelAnimationFrame(id),
): void {
  if (refs.rafIdRef.current !== null) {
    cancelFrame(refs.rafIdRef.current);
    refs.rafIdRef.current = null;
  }

  refs.pendingPointRef.current = null;

  if (refs.isPointerDownRef.current) {
    useBoardStore.temporal.getState().resume();
    refs.isPointerDownRef.current = false;

    if (useBoardStore.getState().currentElement !== null) {
      useBoardStore.getState().setCurrentElement(null);
    }
  }

  refs.startPointRef.current = null;
  refs.freehandPointsRef.current = [];
  refs.dragOffsetsRef.current = [];
  refs.dragOriginRef.current = null;
}

export interface CompletePointerUpOptions {
  refs: PointerInteractionRefs;
  processMove: (point: Point) => void;
  addElement: (element: Element) => void;
  setCurrentElement: (element: Element | null) => void;
  cancelFrame?: (id: number) => void;
  releaseCapture?: () => void;
}

/** Completes an active pointer interaction, resuming temporal history and clearing refs */
export function completePointerUp({
  refs,
  processMove,
  addElement,
  setCurrentElement,
  cancelFrame = (id) => cancelAnimationFrame(id),
  releaseCapture,
}: CompletePointerUpOptions): boolean {
  if (!refs.isPointerDownRef.current) return false;
  refs.isPointerDownRef.current = false;

  if (refs.rafIdRef.current !== null) {
    cancelFrame(refs.rafIdRef.current);
    refs.rafIdRef.current = null;
  }

  if (refs.pendingPointRef.current) {
    processMove(refs.pendingPointRef.current);
    refs.pendingPointRef.current = null;
  }

  // Resume history tracking
  useBoardStore.temporal.getState().resume();

  // Keep one undo step for a drag without reverting unrelated remote edits.
  if (refs.dragOffsetsRef.current.length) {
    const originals = new Map(refs.dragOffsetsRef.current.map((item) => [item.id, item.initialElement]));
    const elements = useBoardStore.getState().elements;
    if (elements.some((el) => originals.has(el.id) && originals.get(el.id) !== el)) {
      const before = followShapes(elements.map((el) => originals.get(el.id) ?? el));
      useBoardStore.temporal.setState((history) => ({
        pastStates: [...history.pastStates.slice(-49), { elements: before }],
        futureStates: [],
      }));
    }
  }

  // Release pointer capture
  releaseCapture?.();

  const current = useBoardStore.getState().currentElement;
  if (current) {
    // Validate minimum size to avoid phantom elements
    let isValid = true;
    if (
      current.type === "triangle" ||
      current.type === "diamond" ||
      current.type === "rectangle" ||
      current.type === "circle"
    ) {
      isValid = current.width > 2 && current.height > 2;
    } else if (current.type === "arrow") {
      const [p1, p2] = current.points;
      isValid = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) > 4;
    } else if (current.type === "freehand") {
      isValid = current.points.length > 0;
    } else if (current.type === "straightLine") {
      const { x1, y1, x2, y2 } = current;
      isValid = Math.hypot(x2 - x1, y2 - y1) > 2;
    }

    if (isValid) {
      addElement(current.type === "arrow" ? connect(current, useBoardStore.getState().elements) : current);
    }
    setCurrentElement(null);
  }

  refs.startPointRef.current = null;
  refs.freehandPointsRef.current = [];
  refs.dragOffsetsRef.current = [];
  refs.dragOriginRef.current = null;
  return true;
}

export function usePointerEvents(
  svgRef: React.RefObject<SVGSVGElement | null>,
  onTextPlacement?: (point: [number, number]) => void,
  screenToCanvas: (x: number, y: number) => { x: number; y: number } = (
    x,
    y,
  ) => ({ x, y }),
) {
  // Store state & actions
  const activeTool = useBoardStore((s) => s.activeTool);
  const strokeColor = useBoardStore((s) => s.strokeColor);
  const fillColor = useBoardStore((s) => s.fillColor);
  const strokeWidth = useBoardStore((s) => s.strokeWidth);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const addElement = useBoardStore((s) => s.addElement);
  const setCurrentElement = useBoardStore((s) => s.setCurrentElement);
  const setSelectedIds = useBoardStore((s) => s.setSelectedIds);
  const updateMultipleElements = useBoardStore((s) => s.updateMultipleElements);
  const deleteElements = useBoardStore((s) => s.deleteElements);

  // Interaction tracking refs
  const isPointerDownRef = useRef(false);
  const [marquee, setMarquee] = useState<BoundingBox | null>(null);
  const selectionBase = useRef<string[] | null>(null);
  const activePointerId = useRef<number | null>(null);
  const startPointRef = useRef<Point | null>(null);
  const freehandPointsRef = useRef<Point[]>([]);
  const dragOffsetsRef = useRef<DragOffset[]>([]);
  const dragOriginRef = useRef<[number, number] | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingPointRef = useRef<Point | null>(null);
  const lastStickyTapRef = useRef<{ id: string; time: number; x: number; y: number } | null>(null);

  // Convert client coordinates to SVG canvas space
  const getCoordinates = useCallback(
    (e: React.PointerEvent<SVGSVGElement>): Point => {
      const svg = svgRef.current;
      if (!svg) {
        return [e.clientX, e.clientY, e.pressure || 0.5];
      }
      const rect = svg.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const { x, y } = screenToCanvas(screenX, screenY); // ← التحويل الوحيد المطلوب
      return [x, y, e.pressure > 0 ? e.pressure : 0.5];
    },
    [svgRef, screenToCanvas],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!e.isPrimary || e.button !== 0 || activePointerId.current !== null) return;
      const point = getCoordinates(e);
      const store = useBoardStore.getState();
      if (store.currentElement?.type === "sticky") {
        if (document.activeElement instanceof HTMLTextAreaElement) {
          document.activeElement.blur();
        } else {
          commitStickyDraft("save");
        }
        return;
      }
      if (activeTool === "sticky") {
        e.preventDefault();
        let hitSticky: Element | null = null;
        for (let i = store.elements.length - 1; i >= 0; i--) {
          if (isPointInElement(point, store.elements[i])) {
            if (store.elements[i].type === "sticky") hitSticky = store.elements[i];
            break;
          }
        }
        if (hitSticky) {
          setSelectedIds([hitSticky.id]);
          setCurrentElement({ ...hitSticky });
        } else {
          setCurrentElement(createSticky(point, store));
        }
        return;
      }
      if (activeTool === "hand" || activeTool === "laser") {
        return;
      }
      // Text tool opens editor at clicked location without pointer capture
      if (activeTool === "text") {
        onTextPlacement?.([point[0], point[1]]);
        return;
      }

      if (activeTool === "select" && !e.shiftKey) {
        let topHit: Element | null = null;
        for (let i = store.elements.length - 1; i >= 0; i--) {
          if (isPointInElement(point, store.elements[i])) {
            topHit = store.elements[i];
            break;
          }
        }
        if (topHit?.type === "sticky") {
          const now = Date.now();
          const last = lastStickyTapRef.current;
          if (
            last &&
            last.id === topHit.id &&
            now - last.time < 400 &&
            Math.hypot(e.clientX - last.x, e.clientY - last.y) < 28
          ) {
            lastStickyTapRef.current = null;
            e.stopPropagation();
            setSelectedIds([topHit.id]);
            setCurrentElement({ ...topHit });
            return;
          }
          lastStickyTapRef.current = { id: topHit.id, time: now, x: e.clientX, y: e.clientY };
        } else {
          lastStickyTapRef.current = null;
        }
      }

      // Pause history tracking during dragging/drawing for smooth performance
      e.stopPropagation();
      useBoardStore.temporal.getState().pause();

      // Capture pointer for drawing & selection dragging
      if (e.currentTarget.isConnected && e.buttons !== 0) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // The pointer may have become inactive between the checks and capture.
        }
      }

      activePointerId.current = e.pointerId;
      isPointerDownRef.current = true;
      startPointRef.current = point;

      const currentElements = useBoardStore.getState().elements;

      switch (activeTool) {
        case "pen": {
          freehandPointsRef.current = [point];
          const newEl: Element = {
            id: generateId(),
            type: "freehand",
            points: [point],
            color: strokeColor,
            size: strokeWidth * 3,
            strokeColor,
            strokeWidth,
          };
          setCurrentElement(newEl);
          break;
        }
        case "rectangle":
        case "circle":
        case "triangle":
        case "diamond": {
          const newEl: Element = {
            id: generateId(),
            type: activeTool,
            x: point[0],
            y: point[1],
            width: 0,
            height: 0,
            strokeColor,
            fillColor,
            strokeStyle: store.strokeStyle,
            fillStyle: store.fillStyle,
            roughness: store.roughness,
            strokeWidth,
          };
          setCurrentElement(newEl);
          break;
        }
        case "straightLine": {
          const newEl: Element = {
            id: generateId(),
            type: "straightLine",
            x1: point[0],
            y1: point[1],
            x2: point[0],
            y2: point[1],
            strokeStyle: store.strokeStyle,
            roughness: store.roughness,
            strokeColor,
            strokeWidth,
          };

          setCurrentElement(newEl);
          break;
        }
        case "arrow": {
          const newEl: Element = {
            id: generateId(),
            type: "arrow",
            strokeStyle: store.strokeStyle,
            points: [point, point],
            strokeColor,
            strokeWidth,
          };
          setCurrentElement(newEl);
          break;
        }

        case "select": {
          // Reverse order to hit test topmost elements first
          let hitElement: Element | null = null;
          for (let i = currentElements.length - 1; i >= 0; i--) {
            if (isPointInElement(point, currentElements[i])) {
              hitElement = currentElements[i];
              break;
            }
          }

          if (hitElement) {
            const isAlreadySelected = selectedIds.includes(hitElement.id);
            const clicked = members(currentElements, [hitElement.id]);
            if (e.shiftKey && isAlreadySelected) {
              setSelectedIds(selectedIds.filter((id) => !clicked.includes(id)));
              break;
            }
            const targetIds = isAlreadySelected ? selectedIds : e.shiftKey ? [...selectedIds, ...clicked] : clicked;
            setSelectedIds(targetIds);

            // Record initial positions for dragging
            dragOriginRef.current = [point[0], point[1]];
            dragOffsetsRef.current = currentElements
              .filter((el) => targetIds.includes(el.id))
              .map((el) => ({
                id: el.id,
                initialElement: el,
              }));
          } else {
            selectionBase.current = e.shiftKey ? selectedIds : [];
            setSelectedIds(selectionBase.current);
            dragOffsetsRef.current = [];
            dragOriginRef.current = null;
          }
          break;
        }

        case "eraser": {
          const toDelete: string[] = [];
          for (const el of currentElements) {
            if (isPointInElement(point, el, 12)) {
              toDelete.push(el.id);
            }
          }
          if (toDelete.length > 0) {
            deleteElements(toDelete);
          }
          break;
        }
      }
    },
    [
      activeTool,
      strokeColor,
      fillColor,
      strokeWidth,
      selectedIds,
      getCoordinates,
      setCurrentElement,
      setSelectedIds,
      deleteElements,
      onTextPlacement,
    ],
  );

  const processPointerMove = useCallback(
    (point: Point) => {
      switch (activeTool) {
        case "pen": {
          const last = freehandPointsRef.current.at(-1);
          if (last && last[0] === point[0] && last[1] === point[1]) return;
          freehandPointsRef.current.push(point);
          const current = useBoardStore.getState().currentElement;
          if (current && current.type === "freehand") {
            setCurrentElement({
              ...current,
              points: [...freehandPointsRef.current],
            });
          }
          break;
        }

        case "rectangle":
        case "triangle":
        case "diamond":
        case "circle": {
          const start = startPointRef.current;
          if (!start) return;

          const x = Math.min(start[0], point[0]);
          const y = Math.min(start[1], point[1]);
          const width = Math.abs(point[0] - start[0]);
          const height = Math.abs(point[1] - start[1]);

          const current = useBoardStore.getState().currentElement;
          if (
            current &&
            (current.type === "rectangle" ||
              current.type === "circle" ||
              current.type === "triangle" ||
              current.type === "diamond")
          ) {
            setCurrentElement({
              ...current,
              x,
              y,
              width,
              height,
            });
          }
          break;
        }
        case "straightLine": {
          const start = startPointRef.current;
          if (!start) return;

          const current = useBoardStore.getState().currentElement;

          if (current && current.type === "straightLine") {
            setCurrentElement({
              ...current,
              x1: start[0],
              y1: start[1],
              x2: point[0],
              y2: point[1],
            });
          }

          break;
        }

        case "arrow": {
          const start = startPointRef.current;
          if (!start) return;

          const current = useBoardStore.getState().currentElement;
          if (current && current.type === "arrow") {
            setCurrentElement({
              ...current,
              points: [start, point],
            });
          }
          break;
        }

        case "select": {
          if (selectionBase.current && startPointRef.current) {
            const [x, y] = startPointRef.current;
            const box = {
              x: Math.min(x, point[0]), y: Math.min(y, point[1]),
              width: Math.abs(point[0] - x), height: Math.abs(point[1] - y),
            };
            setMarquee(box);
            const ids = insideBox(useBoardStore.getState().elements, box);
            setSelectedIds([...new Set([...selectionBase.current, ...ids])]);
            return;
          }
          if (!dragOriginRef.current || dragOffsetsRef.current.length === 0)
            return;
          const [origX, origY] = dragOriginRef.current;
          const dx = point[0] - origX;
          const dy = point[1] - origY;
          if (Math.hypot(dx, dy) > 6) {
            lastStickyTapRef.current = null;
          }

          const updates = dragOffsetsRef.current.map(({ id, initialElement }) => {
            const partial = offsetElement(initialElement, dx, dy);
            if (initialElement.type === "arrow" && dragOffsetsRef.current.length === 1) {
              return { id, partial: { ...partial, startId: null, endId: null } };
            }
            return { id, partial };
          });

          if (updates.length > 0) {
            updateMultipleElements(updates);
          }
          break;
        }

        case "eraser": {
          const currentElements = useBoardStore.getState().elements;
          const toDelete: string[] = [];
          for (const el of currentElements) {
            if (isPointInElement(point, el, 12)) {
              toDelete.push(el.id);
            }
          }
          if (toDelete.length > 0) {
            deleteElements(toDelete);
          }
          break;
        }
      }
    },
    [
      activeTool,
      setCurrentElement,
      updateMultipleElements,
      setSelectedIds,
      deleteElements,
    ],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (activePointerId.current !== e.pointerId || activeTool === "text") return;
      const point = getCoordinates(e);
      pendingPointRef.current = point;

      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(() => {
          rafIdRef.current = null;
          const currentPoint = pendingPointRef.current;
          if (!currentPoint || !isPointerDownRef.current) return;
          pendingPointRef.current = null;
          processPointerMove(currentPoint);
        });
      }
    },
    [activeTool, getCoordinates, processPointerMove],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;
      if (useBoardStore.getState().currentElement) {
        if (activeTool === "pen" && pendingPointRef.current) {
          processPointerMove(pendingPointRef.current);
        }
        pendingPointRef.current = getCoordinates(e);
      }
      if (selectionBase.current) pendingPointRef.current = getCoordinates(e);
      completePointerUp({
        refs: {
          isPointerDownRef,
          rafIdRef,
          pendingPointRef,
          startPointRef,
          freehandPointsRef,
          dragOffsetsRef,
          dragOriginRef,
        },
        processMove: processPointerMove,
        addElement,
        setCurrentElement,
        releaseCapture: () => {
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // Ignore InvalidPointerId
          }
        },
      });
      selectionBase.current = null;
      setMarquee(null);
    },
    [activeTool, addElement, setCurrentElement, processPointerMove, getCoordinates],
  );

  // Cancel pending animation frame and resume history on tool switch or unmount
  const cancelInteraction = useCallback((): void => {
    activePointerId.current = null;
    selectionBase.current = null;
    setMarquee(null);
    cleanupPointerInteraction({
      isPointerDownRef,
      rafIdRef,
      pendingPointRef,
      startPointRef,
      freehandPointsRef,
      dragOffsetsRef,
      dragOriginRef,
    });
  }, []);

  useEffect(() => cancelInteraction, [activeTool, cancelInteraction]);

  return {
    marquee,
    pointerEventsProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: (e: React.PointerEvent<SVGSVGElement>): void => {
        if (activePointerId.current === e.pointerId) cancelInteraction();
      },
      style: {
        touchAction: "none" as const,
        userSelect: "none" as const,
      },
    },
  };
}
