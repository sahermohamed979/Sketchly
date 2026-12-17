"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";


import { useBoardStore } from "../store/board-store";
import { enclosingBox } from "../lib/selection";
import type { Element as BoardElement } from "../types/element.types";

export type Transform = { x: number; y: number; scale: number };

const INITIAL_TRANSFORM: Transform = { x: 0, y: 0, scale: 1 };
const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
export type ZoomAction = "in" | "out" | "reset" | "fit" | "selection";

export function zoomAt(t: Transform, scale: number, x: number, y: number): Transform {
  const next = clamp(scale, MIN_SCALE, MAX_SCALE);
  return { x: x - (x - t.x) * next / t.scale, y: y - (y - t.y) * next / t.scale, scale: next };
}

const clamp = (val: number, min: number, max: number): number =>
  Math.min(Math.max(val, min), max);

type TransformListener = () => void;

/**
 * Keeps pan/zoom off the React render path: mutates a ref + SVG attribute,
 * and only notifies UI subscribers (zoom %) on the next animation frame.
 */
export function useCanvasTransform(mode: "edit" | "view" = "edit", shared?: BoardElement[]) {
  const activeTool = useBoardStore((state) => state.activeTool);
  const activeToolRef = useRef(activeTool);

  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);

  const transformRef = useRef<Transform>({ ...INITIAL_TRANSFORM });
  const viewportGroupRef = useRef<SVGGElement | null>(null);
  const listenersRef = useRef(new Set<TransformListener>());
  const notifyRafRef = useRef<number | null>(null);

  const [isPanning, setIsPanning] = useState(false);

  const subscribe = useCallback((listener: TransformListener) => {
    listenersRef.current.add(listener);

    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const getTransformSnapshot = useCallback(
    (): Transform => transformRef.current,
    [],
  );

  const notifyListeners = useCallback(() => {
    if (notifyRafRef.current !== null) return;

    notifyRafRef.current = requestAnimationFrame(() => {
      notifyRafRef.current = null;
      listenersRef.current.forEach((listener) => listener());
    });
  }, []);

  const applyTransform = useCallback(
    (next: Transform) => {
      transformRef.current = next;

      const group = viewportGroupRef.current;

      if (group) {
        group.setAttribute(
          "transform",
          `translate(${next.x} ${next.y}) scale(${next.scale})`,
        );
      }

      notifyListeners();
    },
    [notifyListeners],
  );

  useEffect(() => {
    return () => {
      if (notifyRafRef.current !== null) {
        cancelAnimationFrame(notifyRafRef.current);
      }
    };
  }, []);

  const zoom = useCallback((action: ZoomAction): void => {
    if (action === "fit" || action === "selection") {
      const { elements, selectedIds } = useBoardStore.getState();
      const items = mode === "view" ? shared ?? [] : elements;
      const selection = new Set(selectedIds);
      const box = enclosingBox(action === "selection" ? items.filter((el) => selection.has(el.id)) : items);
      if (!box) {
        if (action === "fit") applyTransform(INITIAL_TRANSFORM);
        return;
      }
      const scale = clamp(Math.min(
        (innerWidth - (innerWidth > 768 && selectedIds.length ? 500 : 100)) / Math.max(1, box.width),
        (innerHeight - 240) / Math.max(1, box.height),
      ), MIN_SCALE, 4);
      applyTransform({
        scale,
        x: innerWidth / 2 - (box.x + box.width / 2) * scale,
        y: innerHeight / 2 - (box.y + box.height / 2) * scale,
      });
      return;
    }
    const t = transformRef.current;
    const scale = action === "reset" ? 1 : t.scale * (action === "in" ? 1.2 : 1 / 1.2);
    applyTransform(zoomAt(t, scale, window.innerWidth / 2, window.innerHeight / 2));
  }, [applyTransform, mode, shared]);

  // Capture only canvas gestures, leaving dialogs, inputs and sliders alone.
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true, passive: false };
    const touches = new Map<number, PointerEvent>();
    let space = false;
    let keyboardFocus = false;
    let drag: PointerEvent | undefined;
    let pinching = false;
    const isCanvas = (target: EventTarget | null): boolean =>
      target instanceof Element && target.closest("svg") === viewportGroupRef.current?.ownerSVGElement &&
      !target.closest("textarea,input");

    window.addEventListener("keydown", (e) => {
      if (!viewportGroupRef.current || document.querySelector('[role="dialog"]') ||
          (e.target instanceof Element && e.target.closest('input,textarea,[contenteditable=true]'))) return;
      if (e.key === "Tab") keyboardFocus = true;
      if (e.shiftKey && !e.metaKey && !e.ctrlKey && ["Digit1", "Digit2"].includes(e.code)) {
        e.preventDefault();
        zoom(e.code === "Digit1" ? "fit" : "selection");
      }
      if (e.code === "Space" && !keyboardFocus) {
        space = true;
        e.preventDefault();
      }
      if ((e.ctrlKey || e.metaKey) && ["=", "+", "-", "0"].includes(e.key)) {
        e.preventDefault();
        zoom(e.key === "0" ? "reset" : e.key === "-" ? "out" : "in");
      }
    }, options);
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") space = false;
    }, options);

    window.addEventListener("wheel", (e) => {
      if (!isCanvas(e.target)) return;
      e.preventDefault();
      const t = transformRef.current;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) {
        applyTransform(zoomAt(t, t.scale * Math.exp(-dy * 0.003), e.clientX, e.clientY));
      } else {
        applyTransform({ ...t, x: t.x - (e.shiftKey ? dy || dx : dx), y: t.y - (e.shiftKey ? 0 : dy) });
      }
    }, options);

    window.addEventListener("pointerdown", (e) => {
      keyboardFocus = false;
      if (!isCanvas(e.target)) return;
      if (e.pointerType === "touch") {
        touches.set(e.pointerId, e);
        if (touches.size > 1) {
          if (!pinching && !drag) {
            const [first] = touches.values();
            viewportGroupRef.current?.ownerSVGElement?.dispatchEvent(
              new PointerEvent("pointercancel", { pointerId: first.pointerId, bubbles: true }),
            );
          }
          pinching = true;
          drag = undefined;
          e.stopPropagation();
          return;
        }
      }
      if (e.button !== 1 && !(e.button === 0 && (space || mode === "view" || activeToolRef.current === "hand"))) return;
      e.preventDefault();
      e.stopPropagation();
      drag = e;
      setIsPanning(true);
      viewportGroupRef.current?.ownerSVGElement?.setPointerCapture(e.pointerId);
    }, options);

    window.addEventListener("pointermove", (e) => {
      const previous = touches.get(e.pointerId);
      if (previous) touches.set(e.pointerId, e);
      const t = transformRef.current;
      if (previous && pinching) {
        e.stopPropagation();
        const other = Array.from(touches.values()).find((p) => p.pointerId !== e.pointerId);
        if (!other || touches.size !== 2) return;
        const distance = (p: PointerEvent): number => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
        const scale = t.scale * distance(e) / Math.max(1, distance(previous));
        const next = zoomAt(t, scale, (previous.clientX + other.clientX) / 2, (previous.clientY + other.clientY) / 2);
        applyTransform({ ...next, x: next.x + (e.clientX - previous.clientX) / 2, y: next.y + (e.clientY - previous.clientY) / 2 });
      } else if (drag?.pointerId === e.pointerId) {
        e.stopPropagation();
        applyTransform({ ...t, x: t.x + e.clientX - drag.clientX, y: t.y + e.clientY - drag.clientY });
        drag = e;
      }
    }, options);

    function release(e: PointerEvent): void {
      if (e.type === "pointercancel" && e.pointerType === "") return;
      if (touches.delete(e.pointerId) && pinching) {
        e.stopPropagation();
        pinching = touches.size > 0;
      }
      if (drag?.pointerId === e.pointerId) {
        drag = undefined;
        e.stopPropagation();
      }
      if (!pinching && !drag) setIsPanning(false);
    }
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    window.addEventListener("blur", () => {
      space = false;
      drag = undefined;
      pinching = false;
      touches.clear();
      setIsPanning(false);
    }, options);
    return () => controller.abort();
  }, [applyTransform, mode, zoom]);

  const screenToCanvas = useCallback((screenX: number, screenY: number) => {
    const t = transformRef.current;

    return {
      x: (screenX - t.x) / t.scale,
      y: (screenY - t.y) / t.scale,
    };
  }, []);

  const getViewportCenter = useCallback(() => {
    if (typeof window === "undefined") {
      return screenToCanvas(0, 0);
    }

    return screenToCanvas(window.innerWidth / 2, window.innerHeight / 2);
  }, [screenToCanvas]);

  const getScale = useCallback((): number => transformRef.current.scale, []);

  return {
    isPanning,
    zoom,
    viewportGroupRef,
    screenToCanvas,
    getViewportCenter,
    getScale,
    subscribe,
    getTransformSnapshot,
  };
}

/** Subscribe only the zoom % label — does not re-render the board. */
export function useTransformScale(
  subscribe: (listener: TransformListener) => () => void,
  getTransformSnapshot: () => Transform,
): number {
  return useSyncExternalStore(
    subscribe,
    () => getTransformSnapshot().scale,
    () => INITIAL_TRANSFORM.scale,
  );
}
