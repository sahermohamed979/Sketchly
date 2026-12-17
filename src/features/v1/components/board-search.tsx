"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHotkeys } from "react-hotkeys-hook";

import { Button } from "@/src/shared/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/src/shared/components/ui/dialog";
import { Input } from "@/src/shared/components/ui/input";
import type { ZoomAction } from "../hooks/use-canvas-transform";
import { members } from "../lib/selection";
import { useBoardStore } from "../store/board-store";

export function BoardSearch({ zoom }: { zoom: (action: ZoomAction) => void }): React.JSX.Element {
  // Local board search
  const t = useTranslations("main.tools");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const elements = useBoardStore((s) => open ? s.elements : null);
  useHotkeys(["ctrl+f", "meta+f"], () => setOpen(true), {
    preventDefault: true,
    enabled: () => !document.querySelector('[role="dialog"]'),
  });

  const needle = query.trim().toLocaleLowerCase();
  const results = elements?.flatMap((el) =>
    "text" in el && el.text.toLocaleLowerCase().includes(needle) ? [el] : [],
  ) ?? [];

  function focusItem(id: string): void {
    const store = useBoardStore.getState();
    store.setActiveTool("select");
    store.setSelectedIds(members(store.elements, [id]));
    zoom("selection");
    setOpen(false);
  }

  return (
    <>
      <Button variant="ghost" size="icon-sm" title={t("search") + " (Ctrl+F)"}
        aria-label={t("search")} onClick={() => setOpen(true)}>
        <Search />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{t("search")}</DialogTitle>
          <DialogDescription>{t("searchHint")}</DialogDescription>
          <Input autoFocus dir="auto" value={query} aria-label={t("search")}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing && results.length) focusItem(results[0].id);
            }} />
          <div className="max-h-[45dvh] overflow-y-auto">
            {!results.length && <p className="py-3 text-muted-foreground">{t("noResults")}</p>}
            {results.map((el) => (
              <button key={el.id} className="flex w-full items-center gap-2 rounded-md p-2 text-start hover:bg-muted focus-visible:ring-2"
                onClick={() => focusItem(el.id)}>
                <span className="size-3 shrink-0 rounded-sm border" style={{ backgroundColor: el.type === "sticky" ? el.fillColor : el.color }} />
                <span dir="auto" className="truncate">{el.text}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
