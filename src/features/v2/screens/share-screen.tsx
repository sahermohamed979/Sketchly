"use client";

import { useRef } from "react";
import { Loader } from "lucide-react";

import { cn } from "@/src/shared/lib/utils";

import { CanvasSvgLayer } from "../../v1/components/canvas-svg-layer";
import { SelectionOverlay } from "../../v1/components/selection-overlay";
import ZoomUndoButtons from "../../v1/components/zoom-undo-buttons";
import { useCanvasTransform } from "../../v1/hooks/use-canvas-transform";
import { gridStyleMap } from "../../v1/constants/grid.constant";
import { useRevalidateLink } from "../hooks/share-hook";
import ErrorShare from "../components/error-share";
import SaveButton from "../components/save-button";
import SideDropDown from "../../v1/components/side-drop-down";
import { LegalModal } from "@/src/shared/components/legal-modal";

export function ShareScreen({ token }: { token: string }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const exportContainerRef = useRef<HTMLDivElement | null>(null);
  const revalidateLink = useRevalidateLink(token);
  const boardData = revalidateLink.data?.data;

  const {
    isPanning,
    zoom,
    viewportGroupRef,
    getScale,
    subscribe,
    getTransformSnapshot,
  } = useCanvasTransform("view", boardData?.elements);

  const gridStyle = gridStyleMap[boardData?.backgroundGrid ?? "none"] ?? {};

  // Loading
  if (revalidateLink.isPending) {
    return (
      <div className="flex h-screen w-screen items-center justify-center">
        <Loader className="animate-spin h-16 w-16 text-primary" />
      </div>
    );
  }

  // Error — invalid token, expired link, etc.
  if (revalidateLink.isError) {
    const message =
      revalidateLink.error?.message ??
      "This share link is no longer available.";
    const isExpired = message.toLowerCase().includes("expir");
    return <ErrorShare isExpired={isExpired} message={message} />;
  }

  return (
    <main
      className={cn(
        "relative h-screen w-screen overflow-hidden",
        isPanning ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      <h1 className="sr-only">
        Sketchly — Interactive Virtual Whiteboard & Sketching App
      </h1>
      <div
        dir="ltr"
        className={cn("w-full h-full  touch-none", boardData?.backgroundColor)}
        style={gridStyle}
        ref={exportContainerRef}
      >
        <CanvasSvgLayer
          ref={svgRef}
          readonly={true}
          elementsShared={boardData?.elements}
          viewportGroupRef={viewportGroupRef}
        >
          <SelectionOverlay getScale={getScale} />
        </CanvasSvgLayer>
        <ZoomUndoButtons
          zoom={zoom}
          subscribe={subscribe}
          getTransformSnapshot={getTransformSnapshot}
          readonly={true}
        />
      </div>
      <SideDropDown
        containerRef={exportContainerRef}
        backgroundColor={boardData?.backgroundColor}
        readonly={true}
      />
      <SaveButton savedData={boardData} />
      <LegalModal />
    </main>
  );
}
