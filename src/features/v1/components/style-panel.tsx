"use client";

import { Button } from "@/src/shared/components/ui/button";
import { useBoardStore } from "../store/board-store";
import { Slider } from "@/src/shared/components/ui/slider";
import type { Element } from "../types/element.types";

import { ColorPicker } from "./color-picker";
import { ShapeOptions } from "./shape-options";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Minus, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { NOTE_COLORS, NOTE_INK } from "../lib/sticky";

const STROKE_COLORS = ["#1e1e1e", "#e03131", "#2f9e44", "#1971c2", "#f08c00"];
const FILL_COLORS = ["transparent", "#ffc9c9", "#b2f2bb", "#a5d8ff", "#ffec99"];
const FONT_SIZE_MIN = 10;
const FONT_SIZE_MAX = 72;
const FONT_SIZE_STEP = 4;
const FONT_SIZE_PRESETS = [
  { label: "S", size: 14 },
  { label: "M", size: 20 },
  { label: "L", size: 28 },
  { label: "XL", size: 40 },
] as const;

function getElementStrokeColor(el: Element): string | undefined {
  if (el.type === "sticky") return el.color;
  if (el.type === "freehand") return el.strokeColor || el.color;
  if (el.type === "text") return el.strokeColor || el.color;
  if (
    el.type === "rectangle" ||
    el.type === "circle" ||
    el.type === "triangle" ||
    el.type === "diamond" ||
    el.type === "straightLine" ||
    el.type === "arrow"
  ) {
    return el.strokeColor;
  }
  return undefined;
}

function getElementFillColor(el: Element): string | undefined {
  if (el.type === "sticky") return el.fillColor;
  if (
    el.type === "rectangle" ||
    el.type === "circle" ||
    el.type === "triangle" ||
    el.type === "diamond"
  ) {
    return el.fillColor;
  }
  return undefined;
}

function getElementStrokeWidth(el: Element): number | undefined {
  if (el.type === "freehand") {
    return el.strokeWidth ?? (el.size ? Math.round(el.size / 3) : undefined);
  }
  if (
    el.type === "rectangle" ||
    el.type === "circle" ||
    el.type === "triangle" ||
    el.type === "diamond" ||
    el.type === "straightLine" ||
    el.type === "arrow"
  ) {
    return el.strokeWidth;
  }
  return undefined;
}

function getElementFontSize(el: Element): number | undefined {
  if (el.type === "text" || el.type === "sticky") return el.fontSize;
  return undefined;
}

export function StylePanel() {
  const t = useTranslations("main.toolTip");
  const [isPanelOpen, setIsPanelOpen] = useState(true);

  const activeTool = useBoardStore((s) => s.activeTool);
  const draft = useBoardStore((s) => s.currentElement?.type === "sticky" ? s.currentElement : null);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const elements = useBoardStore((s) => s.elements);
  const strokeColor = useBoardStore((s) => s.strokeColor);
  const fillColor = useBoardStore((s) => s.fillColor);
  const strokeWidth = useBoardStore((s) => s.strokeWidth);
  const fontSize = useBoardStore((s) => s.fontSize);

  const setStrokeColor = useBoardStore((s) => s.setStrokeColor);
  const setFillColor = useBoardStore((s) => s.setFillColor);
  const setStrokeWidth = useBoardStore((s) => s.setStrokeWidth);
  const setFontSize = useBoardStore((s) => s.setFontSize);
  const updateElement = useBoardStore((s) => s.updateElement);

  const isSelection = selectedIds.length > 0;
  const selectedElements = isSelection
    ? elements.filter((el) => selectedIds.includes(el.id))
    : [];

  const DRAWING_TOOLS = [
    "pen",
    "straightLine",
    "rectangle",
    "circle",
    "triangle",
    "diamond",
    "arrow",
    "text",
    "sticky",
  ];

  // If selection exists but no matching elements found
  if (isSelection && selectedElements.length === 0) {
    return null;
  }

  // If no selection and active tool is not a styling/drawing tool
  if (!isSelection && !DRAWING_TOOLS.includes(activeTool)) {
    return null;
  }

  // Determine which style controls should be displayed
  const isNote = isSelection ? selectedElements.every((el) => el.type === "sticky") : activeTool === "sticky";
  const showStrokeColor = isSelection
    ? selectedElements.some((el) => el.type !== "image")
    : DRAWING_TOOLS.includes(activeTool);

  const showFillColor = isSelection
    ? selectedElements.some(
        (el) =>
          el.type === "rectangle" ||
          el.type === "circle" ||
          el.type === "triangle" ||
          el.type === "sticky" || el.type === "diamond",
      )
    : activeTool === "rectangle" ||
      activeTool === "circle" ||
      activeTool === "triangle" ||
      activeTool === "sticky" || activeTool === "diamond";

  const showStrokeWidth = isSelection
    ? selectedElements.some((el) => el.type !== "image" && el.type !== "text" && el.type !== "sticky")
    : !isNote && activeTool !== "text" && DRAWING_TOOLS.includes(activeTool);

  const showFontSize = isSelection
    ? selectedElements.some((el) => el.type === "text" || el.type === "sticky")
    : isNote || activeTool === "text";

  // If no style options are relevant (e.g. image selected), don't render panel
  if (!showStrokeColor && !showFillColor && !showStrokeWidth && !showFontSize) {
    return null;
  }

  // Determine current active values to highlight in UI
  const firstSelected = draft ?? selectedElements[0];
  const currentStrokeColor =
    firstSelected
      ? (getElementStrokeColor(firstSelected) ?? strokeColor)
      : isNote && strokeColor === "var(--primary)" ? NOTE_INK : strokeColor;

  const currentFillColor =
    firstSelected
      ? (getElementFillColor(firstSelected) ?? fillColor)
      : isNote && fillColor === "transparent" ? NOTE_COLORS[0] : fillColor;

  const currentStrokeWidth =
    isSelection && firstSelected
      ? (getElementStrokeWidth(firstSelected) ?? strokeWidth)
      : strokeWidth;

  const currentFontSize = firstSelected
    ? (getElementFontSize(firstSelected) ?? fontSize)
    : fontSize;

  // Apply to selected elements as well as store defaults
  const handleStrokeColorChange = (color: string) => {
    setStrokeColor(color);
    if (draft) {
      useBoardStore.getState().setCurrentElement({ ...draft, color });
      return;
    }
    if (isSelection) {
      selectedElements.forEach((el) => {
        if (el.type === "sticky") {
          updateElement(el.id, { color });
        } else if (el.type === "freehand" || el.type === "text") {
          updateElement(el.id, { strokeColor: color, color });
        } else if (el.type !== "image") {
          updateElement(el.id, { strokeColor: color });
        }
      });
    }
  };

  const handleFillColorChange = (color: string) => {
    setFillColor(color);
    if (draft) {
      useBoardStore.getState().setCurrentElement({ ...draft, fillColor: color });
      return;
    }
    if (isSelection) {
      selectedElements.forEach((el) => {
        if (
          el.type === "rectangle" ||
          el.type === "circle" ||
          el.type === "triangle" ||
          el.type === "sticky" || el.type === "diamond"
        ) {
          updateElement(el.id, { fillColor: color });
        }
      });
    }
  };

  const handleStrokeWidthChange = (width: number) => {
    setStrokeWidth(width);
    if (isSelection) {
      selectedElements.forEach((el) => {
        if (el.type === "freehand") {
          updateElement(el.id, { strokeWidth: width, size: width * 3 });
        } else if (el.type !== "image") {
          updateElement(el.id, { strokeWidth: width });
        }
      });
    }
  };

  const handleFontSizeChange = (size: number) => {
    setFontSize(size);
    if (draft) {
      useBoardStore.getState().setCurrentElement({ ...draft, fontSize: size });
      return;
    }
    if (isSelection) {
      selectedElements.forEach((el) => {
        if (el.type === "text" || el.type === "sticky") {
          updateElement(el.id, { fontSize: size });
        }
      });
    }
  };

  const stepFontSize = (delta: number) => {
    const next = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, currentFontSize + delta));
    handleFontSizeChange(next);
  };

  const stepStrokeWidth = (delta: number) => {
    const next = Math.min(20, Math.max(1, currentStrokeWidth + delta));
    handleStrokeWidthChange(next);
  };

  const cycleFontSizePreset = () => {
    const nextPreset = FONT_SIZE_PRESETS.find((preset) => preset.size > currentFontSize) ?? FONT_SIZE_PRESETS[0];
    handleFontSizeChange(nextPreset.size);
  };

  return (
    <div
      data-note-style=""
      onMouseDown={(event) => {
        if (draft && event.target instanceof Element && event.target.closest("button")) event.preventDefault();
      }}
      onPointerDown={(event) => {
        if (draft && event.target instanceof Element && event.target.closest("button")) event.preventDefault();
      }}
      className="absolute top-25 left-6 z-20 flex flex-col gap-3 rounded-xl border border-gray-200 bg-card md:p-2 shadow-lg backdrop-blur-md"
    >
      <div
        className={`flex-col gap-2.5 md:gap-3 ${
          isPanelOpen ? "flex p-2.5 md:p-3" : "hidden p-0"
        } md:flex`}
      >
        {/* Stroke Color */}
        {showStrokeColor && (
          <div className="flex flex-col  gap-1">
            <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider hidden md:block">
              {t("color")}
            </span>
            <div className="grid grid-cols-2 gap-1.5 md:flex md:flex-row">
              {STROKE_COLORS.map((c) => (
                <Button
                  key={c}
                  aria-label={t("color") + " " + c}
                  type="button"
                  className={`h-6 w-6 rounded-full border border-gray-300 transition-transform ${
                    currentStrokeColor === c
                      ? "scale-110 ring-2 ring-blue-500"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => handleStrokeColorChange(c)}
                />
              ))}
              <ColorPicker
                label={t("color")}
                currentStrokeColor={currentStrokeColor}
                handleStrokeColorChange={handleStrokeColorChange}
              />
            </div>
          </div>
        )}

        {/* Fill Color */}
        {showFillColor && (
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider hidden md:block">
              {t("fill")}
            </span>
            <div className="grid grid-cols-2 gap-1.5 md:flex md:flex-row">
              {(isNote ? NOTE_COLORS : FILL_COLORS).map((c) => (
                <Button
                  key={c}
                  aria-label={t("fill") + " " + c}
                  type="button"
                  className={`h-6 w-6 rounded-full border border-gray-300 transition-transform ${
                    currentFillColor === c
                      ? "scale-110 ring-2 ring-blue-500"
                      : "hover:scale-105"
                  } ${c === "transparent" ? "bg-card relative overflow-hidden" : ""}`}
                  style={{
                    backgroundColor: c !== "transparent" ? c : undefined,
                  }}
                  onClick={() => handleFillColorChange(c)}
                >
                  {c === "transparent" && (
                    <div className="absolute inset-0 flex items-center justify-center text-[9px] text-gray-400 font-bold">
                      /
                    </div>
                  )}
                </Button>
              ))}
              <ColorPicker
                label={t("fill")}
                currentStrokeColor={currentFillColor}
                handleStrokeColorChange={handleFillColorChange}
              />
            </div>
          </div>
        )}

        {/* Stroke Width */}
        <ShapeOptions items={selectedElements} />
        {showStrokeWidth && (
          <div className="flex flex-col gap-1">
            {/* Mobile compact vertical stepper */}
            <div className="flex flex-col items-center gap-1 md:hidden">
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7 rounded-lg"
                disabled={currentStrokeWidth >= 20}
                aria-label={t("width")}
                title={`${t("width")}: ${currentStrokeWidth}px`}
                onClick={() => stepStrokeWidth(2)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
              <span className="flex h-6 min-w-7 items-center justify-center rounded-md bg-muted/70 px-1 text-[11px] font-semibold tabular-nums text-foreground">
                {currentStrokeWidth}
              </span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7 rounded-lg"
                disabled={currentStrokeWidth <= 1}
                aria-label={t("width")}
                title={`${t("width")}: ${currentStrokeWidth}px`}
                onClick={() => stepStrokeWidth(-2)}
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Desktop readout + slider */}
            <div className="hidden md:flex md:flex-col md:gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  {t("width")}
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {currentStrokeWidth}px
                </span>
              </div>
              <div dir="ltr" className="px-1 pt-1 pb-1">
                <Slider
                  dir="ltr"
                  min={1}
                  max={20}
                  step={1}
                  value={currentStrokeWidth}
                  onValueChange={(value) => {
                    if (typeof value === "number") {
                      handleStrokeWidthChange(value);
                    }
                  }}
                  className="w-36"
                />
              </div>
            </div>
          </div>
        )}

        {/* Font Size */}
        {showFontSize && (
          <div className="flex flex-col gap-1">
            {/* Mobile compact vertical stepper + 1-tap preset cycler */}
            <div className="flex flex-col items-center gap-1 md:hidden">
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7 rounded-lg"
                disabled={currentFontSize >= FONT_SIZE_MAX}
                aria-label={t("increaseSize")}
                title={t("increaseSize")}
                onClick={() => stepFontSize(FONT_SIZE_STEP)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
              <button
                type="button"
                aria-label={t("cycleSize")}
                title={`${t("size")}: ${currentFontSize}px`}
                onClick={cycleFontSizePreset}
                className="flex h-6 min-w-7 items-center justify-center rounded-md bg-muted/70 px-1 text-[11px] font-semibold tabular-nums text-foreground transition-colors hover:bg-muted active:scale-95"
              >
                {currentFontSize}
              </button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-7 w-7 rounded-lg"
                disabled={currentFontSize <= FONT_SIZE_MIN}
                aria-label={t("decreaseSize")}
                title={t("decreaseSize")}
                onClick={() => stepFontSize(-FONT_SIZE_STEP)}
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Desktop presets + readout + slider */}
            <div className="hidden md:flex md:flex-col md:gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  {t("size")}
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {currentFontSize}px
                </span>
              </div>
              <div dir="ltr" className="flex gap-1">
                {FONT_SIZE_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={currentFontSize === preset.size ? "secondary" : "ghost"}
                    aria-pressed={currentFontSize === preset.size}
                    className="h-7 flex-1 px-1 text-xs font-semibold"
                    onClick={() => handleFontSizeChange(preset.size)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <div dir="ltr" className="px-1 pt-1 pb-1">
                <Slider
                  dir="ltr"
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  step={1}
                  value={currentFontSize}
                  onValueChange={(value) => {
                    if (typeof value === "number") {
                      handleFontSizeChange(value);
                    }
                  }}
                  className="w-36"
                />
              </div>
            </div>
          </div>
        )}
      </div>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-8 w-8 shrink-0 cursor-pointer flex justify-center items-center self-center   md:hidden "
        aria-expanded={isPanelOpen}
        onClick={() => setIsPanelOpen((isOpen) => !isOpen)}
      >
        {isPanelOpen ? (
          <PanelLeftClose className="h-4 w-4 rotate-90 md:rotate-0" />
        ) : (
          <PanelLeftOpen className="h-4 w-4 rotate-90 md:rotate-0" />
        )}
      </Button>
    </div>
  );
}
