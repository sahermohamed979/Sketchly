"use client";

import React, { forwardRef, useRef } from "react";

import { useBoardStore } from "../store/board-store";
import { ElementRenderer } from "./element-renderer";
import { StickyPaper } from "./sticky-paper";

import type { Element } from "../types/element.types";

export interface CanvasSvgLayerProps extends React.SVGProps<SVGSVGElement> {
  children?: React.ReactNode;
  viewportGroupRef?: React.RefObject<SVGGElement | null>;
  elementsShared?: Element[] | [];
  elements?: Element[];
  currentElement?: Element | null;
  readonly: boolean;
}

export const CanvasSvgLayer = forwardRef<SVGSVGElement, CanvasSvgLayerProps>(
  (
    {
      children,
      className = "",
      style,
      viewportGroupRef,
      readonly,
      elementsShared,
      elements: elementsProp,
      currentElement: currentElementProp,
      ...props
    },
    ref,
  ) => {
    const isExternal = Boolean(readonly || elementsProp);
    const laser = useBoardStore((s) => !isExternal && s.activeTool === "laser");
    const dot = useRef<SVGCircleElement>(null);
    const storeElements = useBoardStore((s) => (isExternal ? null : s.elements));
    const storeCurrentElement = useBoardStore((s) =>
      isExternal || currentElementProp !== undefined ? null : s.currentElement,
    );

    const elementsToRender =
      elementsProp ?? (readonly ? elementsShared ?? [] : storeElements ?? []);
    const currentElementToRender =
      currentElementProp !== undefined
        ? currentElementProp
        : !readonly
          ? storeCurrentElement
          : null;

    return (
      <svg
        ref={ref}
        onPointerMoveCapture={(event) => {
          if (!dot.current) return;
          dot.current.setAttribute("cx", String(event.clientX));
          dot.current.setAttribute("cy", String(event.clientY));
        }}
        onPointerOutCapture={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
            dot.current?.setAttribute("cx", "-50");
          }
        }}
        className={`fixed inset-0 h-full w-full touch-none select-none  ${className}`}
        style={style}
        onDoubleClick={() => {
          if (isExternal) return;
          const store = useBoardStore.getState();
          if (store.activeTool !== "select" || store.currentElement) return;
          const note = store.elements.find((el) => el.id === store.selectedIds[0]);
          if (note?.type === "sticky") store.setCurrentElement(note);
        }}
        {...props}
      >
        <g ref={viewportGroupRef} transform="translate(0 0) scale(1)">
          {/* Persistent board elements */}
          {elementsToRender.map((element) =>
            currentElementToRender?.id === element.id ? null : (
              <ElementRenderer key={element.id} element={element} />
            ),
          )}

          {/* Current drawing */}
          {currentElementToRender?.type === "sticky" && !readonly ? (
            <StickyPaper key={currentElementToRender.id} note={currentElementToRender} editing />
          ) : currentElementToRender && (
            <ElementRenderer element={currentElementToRender} />
          )}

          {/* Selection */}
          {children}
        </g>
        {laser && <circle ref={dot} cx={-50} cy={0} r={6} className="pointer-events-none fill-destructive stroke-white" />}
      </svg>
    );
  },
);

CanvasSvgLayer.displayName = "CanvasSvgLayer";
