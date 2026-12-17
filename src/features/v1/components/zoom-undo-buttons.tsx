"use client";

import { Button } from "@/src/shared/components/ui/button";
import { Focus, Maximize, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStore } from "zustand";

import { useBoardStore } from "../store/board-store";
import { BoardSearch } from "./board-search";
import {
  useTransformScale,
  type Transform,
  type ZoomAction,
} from "../hooks/use-canvas-transform";

interface ZoomIndicatorProps {
  subscribe: (listener: () => void) => () => void;
  getTransformSnapshot: () => Transform;
  readonly?: boolean;
  zoom: (action: ZoomAction) => void;
  session?: boolean;
}

export default function ZoomUndoButtons({
  subscribe,
  getTransformSnapshot,
  readonly,
  zoom,
  session,
}: ZoomIndicatorProps) {
  const t = useTranslations("main.tools");
  const selected = useBoardStore((state) => state.selectedIds.length > 0);
  const { undo, redo } = useBoardStore.temporal.getState();
  const canUndo = useStore(
    useBoardStore.temporal,
    (s) => (readonly ? false : s.pastStates.length > 0),
  );
  const canRedo = useStore(
    useBoardStore.temporal,
    (s) => (readonly ? false : s.futureStates.length > 0),
  );

  const scale = useTransformScale(subscribe, getTransformSnapshot);
  const percentage = Math.round(scale * 100);

  return (
    <div dir="ltr" className={`fixed left-3 z-30 flex items-center gap-0.5 rounded-xl border bg-card p-1 text-xs font-medium shadow-md max-[380px]:[&>button]:px-1 max-[380px]:[&>button]:w-7 max-[380px]:[&>button:nth-child(2)]:w-12 sm:bottom-5 sm:left-5 ${session ? "bottom-16" : "bottom-3"}`}>
      <Button variant="ghost" size="icon-sm" aria-label={t("zoomOut")} onClick={() => zoom("out")} disabled={scale <= 0.1}>
        <Minus />
      </Button>
      <Button variant="ghost" size="sm" className="w-15 tabular-nums" title={t("zoomReset")} onClick={() => zoom("reset")}>
        {percentage}%
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={t("zoomIn")} onClick={() => zoom("in")} disabled={scale >= 10}>
        <Plus />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={t("fit")} title={t("fit") + " (Shift+1)"} onClick={() => zoom("fit")}>
        <Maximize />
      </Button>
      {!readonly && selected && (
        <Button variant="ghost" size="icon-sm" aria-label={t("focus")} title={t("focus") + " (Shift+2)"} onClick={() => zoom("selection")}>
          <Focus />
        </Button>
      )}
      {!readonly && (
        <>
          <span className="mx-1 h-5 border-s" />
          <BoardSearch zoom={zoom} />
          <Button variant="ghost" size="icon-sm" aria-label={t("undo")} disabled={!canUndo} onClick={() => undo()}>
            <Undo2 />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t("redo")} disabled={!canRedo} onClick={() => redo()}>
            <Redo2 />
          </Button>
        </>
      )}
    </div>
  );
}
