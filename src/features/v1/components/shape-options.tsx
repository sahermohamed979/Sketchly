"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/src/shared/components/ui/button";
import { useBoardStore } from "../store/board-store";
import type { Element, FillStyle, StrokeStyle } from "../types/element.types";

const STROKES = ["solid", "dashed", "dotted"] as const;
const FILLS = ["solid", "hachure", "cross-hatch"] as const;
const SHAPES = ["rectangle", "circle", "triangle", "diamond"];

export function ShapeOptions({ items }: { items: Element[] }): React.JSX.Element | null {
  // Current style
  const t = useTranslations("main.toolTip");
  const tool = useBoardStore((s) => s.activeTool);
  const stroke = useBoardStore((s) => s.strokeStyle);
  const fill = useBoardStore((s) => s.fillStyle);
  const shape = items.find((item) => "width" in item && "strokeWidth" in item);
  const line = items.find((item) => item.type === "straightLine" || item.type === "arrow");
  if (!shape && !line && !SHAPES.includes(tool) && tool !== "straightLine" && tool !== "arrow") return null;

  // Update a selection as one undo step.
  function apply(style: { strokeStyle: StrokeStyle } | { fillStyle: FillStyle }): void {
    const store = useBoardStore.getState();
    if ("fillStyle" in style) store.setFillStyle(style.fillStyle);
    else store.setStrokeStyle(style.strokeStyle);
    const targets = items.filter((item) => SHAPES.includes(item.type) ||
      ("strokeStyle" in style && (item.type === "straightLine" || item.type === "arrow")));
    if (targets.length) store.updateMultipleElements(targets.map(({ id }) => ({ id, partial: style })));
  }

  const selected = shape ?? line;
  const activeStroke = selected && "strokeWidth" in selected ? selected.strokeStyle ?? "solid" : stroke;
  const activeFill = shape && "fillStyle" in shape ? shape.fillStyle ?? "solid" : fill;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1 max-md:flex-col">
        {STROKES.map((key) => (
          <Button key={key} title={t(key)} aria-label={t(key)} aria-pressed={activeStroke === key}
            variant={activeStroke === key ? "secondary" : "ghost"} className="h-7 flex-1 p-1"
            onClick={() => apply({ strokeStyle: key })}>
            <span className="w-full min-w-4 border-t-2" style={{ borderTopStyle: key }} />
          </Button>
        ))}
      </div>
      {(shape || SHAPES.includes(tool)) && (
        <div className="flex gap-1 max-md:flex-col">
          {FILLS.map((key) => (
            <Button key={key} title={t("fill") + " " + t(key)} aria-label={t("fill") + " " + t(key)}
              aria-pressed={activeFill === key} variant={activeFill === key ? "secondary" : "ghost"}
              className="h-7 flex-1 p-1" onClick={() => apply({ fillStyle: key })}>
              <span className="size-4 rounded-sm border border-current" style={{
                background: key === "solid" ? "currentColor" :
                  (key === "cross-hatch" ? "repeating-linear-gradient(45deg,currentColor 0 1px,transparent 1px 4px)," : "") +
                  "repeating-linear-gradient(-45deg,currentColor 0 1px,transparent 1px 4px)",
              }} />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
