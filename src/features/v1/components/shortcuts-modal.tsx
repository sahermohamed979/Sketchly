"use client";

import { Keyboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHotkeys } from "react-hotkeys-hook";

import { Button } from "@/src/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/src/shared/components/ui/dialog";

interface ShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ShortcutGroup = {
  category: "tools" | "editing" | "view";
  items: readonly { id: string; keys: readonly string[] }[];
};

const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    category: "tools",
    items: [
      { id: "select", keys: ["V"] },
      { id: "hand", keys: ["H"] },
      { id: "pen", keys: ["P"] },
      { id: "line", keys: ["L"] },
      { id: "rectangle", keys: ["R"] },
      { id: "circle", keys: ["O"] },
      { id: "diamond", keys: ["D"] },
      { id: "arrow", keys: ["A"] },
      { id: "text", keys: ["T"] },
      { id: "sticky", keys: ["N"] },
      { id: "laser", keys: ["K"] },
      { id: "eraser", keys: ["E"] },
    ],
  },
  {
    category: "view",
    items: [
      { id: "search", keys: ["Ctrl/⌘", "F"] },
      { id: "pan", keys: ["Space", "Drag"] },
      { id: "zoomIn", keys: ["Ctrl/⌘", "+"] },
      { id: "zoomOut", keys: ["Ctrl/⌘", "-"] },
      { id: "zoomReset", keys: ["Ctrl/⌘", "0"] },
      { id: "zoomFit", keys: ["Shift", "1"] },
      { id: "zoomSelection", keys: ["Shift", "2"] },
      { id: "openShortcuts", keys: ["?"] },
    ],
  },
  {
    category: "editing",
    items: [
      { id: "undo", keys: ["Ctrl/⌘", "Z"] },
      { id: "redo", keys: ["Ctrl/⌘", "Y"] },
      { id: "copy", keys: ["Ctrl/⌘", "C"] },
      { id: "cut", keys: ["Ctrl/⌘", "X"] },
      { id: "paste", keys: ["Ctrl/⌘", "V"] },
      { id: "duplicate", keys: ["Ctrl/⌘", "D"] },
      { id: "selectAll", keys: ["Ctrl/⌘", "A"] },
      { id: "group", keys: ["Ctrl/⌘", "G"] },
      { id: "ungroup", keys: ["Ctrl/⌘", "Shift", "G"] },
      { id: "editNote", keys: ["Enter"] },
      { id: "saveNote", keys: ["Ctrl/⌘", "Enter"] },
      { id: "delete", keys: ["Del"] },
      { id: "nudge", keys: ["↑ ↓ ← →"] },
      { id: "nudgeLarge", keys: ["Shift", "↑ ↓ ← →"] },
      { id: "deselect", keys: ["Esc"] },
    ],
  },
];

export function ShortcutsModal({ open, onOpenChange }: ShortcutsModalProps): React.JSX.Element {
  // Translation
  const t = useTranslations("main.shortcuts");

  // Hotkeys
  useHotkeys(
    ["?", "shift+/"],
    () => onOpenChange(!open),
    {
      preventDefault: true,
      enableOnFormTags: false,
      useKey: true,
      enabled: () => open || !document.querySelector('[role="dialog"]'),
    },
    [open, onOpenChange],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-full flex-col gap-4 overflow-hidden p-4 sm:max-w-2xl sm:p-6">
        <DialogHeader className="shrink-0 space-y-1.5 text-start">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Keyboard className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold sm:text-lg">
                {t("title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {t("description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Shortcut Groups */}
        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SHORTCUT_GROUPS.slice(0, 2).map((group) => (
              <section
                key={group.category}
                className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3"
              >
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t(`categories.${group.category}`)}
                </h2>
                <ul className="space-y-1.5">
                  {group.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      <span className="text-foreground">{t(`items.${item.id}`)}</span>
                      <span dir="ltr" className="flex shrink-0 items-center gap-1">
                        {item.keys.map((key) => (
                          <kbd
                            key={key}
                            className="inline-flex min-w-6 items-center justify-center rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground shadow-xs"
                          >
                            {key}
                          </kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {SHORTCUT_GROUPS.slice(2).map((group) => (
            <section
              key={group.category}
              className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-3"
            >
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t(`categories.${group.category}`)}
              </h2>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <span className="text-foreground">{t(`items.${item.id}`)}</span>
                    <span dir="ltr" className="flex shrink-0 items-center gap-1">
                      {item.keys.map((key) => (
                        <kbd
                          key={key}
                          className="inline-flex min-w-6 items-center justify-center rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground shadow-xs"
                        >
                          {key}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end border-t border-border/70 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-7 cursor-pointer text-xs"
          >
            {t("close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
