"use client";

import { useState } from "react";

import { Popover } from "@base-ui/react/popover";
import { Sketch } from "@uiw/react-color";
import { Pipette } from "lucide-react";

import { Button } from "@/src/shared/components/ui/button";
import { useBoardStore } from "../store/board-store";

function getContrastColor(hex: string): string {
  if (!hex || hex === "transparent") return "text-foreground";

  let cleanHex = hex.replace("#", "").trim();
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (cleanHex.length !== 6) return "text-foreground";

  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);

  // Perceived brightness formula (YIQ/HSP)
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;

  return brightness > 145 ? "text-zinc-900" : "text-white";
}

export function ColorPicker({
  label,
  currentStrokeColor,
  handleStrokeColorChange,
}: {
  label: string;
  currentStrokeColor: string;
  handleStrokeColorChange: (color: string) => void;
}): React.JSX.Element {
  // Keep partial HEX input local while typing.
  const [draft, setDraft] = useState<string | null>(null);
  const color = /^#[0-9a-f]{6}$/i.test(currentStrokeColor) ? currentStrokeColor : "#1e1e1e";

  function applyHex(raw: string): void {
    const value = raw.replace(/^#/, "").trim();
    if (/^[a-f0-9]{6}$/i.test(value)) handleStrokeColorChange("#" + value);
    else if (/^[a-f0-9]{3}$/i.test(value)) {
      handleStrokeColorChange("#" + Array.from(value, (c) => c + c).join(""));
    }
    setDraft(null);
  }

  return (
    <Popover.Root onOpenChange={(open) => {
      if (open) return;
      setDraft(null);
      if (useBoardStore.getState().currentElement?.type === "sticky") {
        requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>("[data-note-id] textarea")?.focus());
      }
    }}>
      <Popover.Trigger
        aria-label={label}
        title={label}
        render={<Button type="button" className="size-6 rounded-full border p-0" style={{ backgroundColor: currentStrokeColor }} />}
      >
        <Pipette size={14} className={getContrastColor(currentStrokeColor)} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} className="z-50">
          <Popover.Popup data-note-style="" dir="ltr" className="max-h-[var(--available-height)] overflow-auto rounded-xl border bg-card shadow-lg outline-none">
            <Sketch
              color={color}
              disableAlpha
              editableDisable={false}
              onChange={({ hex }) => {
                setDraft(null);
                handleStrokeColorChange(hex);
              }}
            />
            <label className="flex items-center gap-2 p-2 text-xs">
              HEX
              <input
                className="w-32 rounded border bg-background p-1 font-mono uppercase"
                value={draft ?? color}
                maxLength={7}
                onFocus={(event) => event.target.select()}
                onChange={(event) => {
                  const value = event.target.value;
                  setDraft(value);
                  if (/^#?[a-f0-9]{6}$/i.test(value)) applyHex(value);
                }}
                onBlur={() => { if (draft !== null) applyHex(draft); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
              />
            </label>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
