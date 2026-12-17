"use client";

import { AlignCenterHorizontal, AlignCenterVertical, AlignStartHorizontal, AlignStartVertical, CopyPlus, Group, Trash2, Ungroup } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/src/shared/components/ui/button";
import { runAction, type BoardAction } from "../lib/board-actions";
import { useBoardStore } from "../store/board-store";

const ICONS = {
  duplicate: CopyPlus, group: Group, ungroup: Ungroup, delete: Trash2,
  alignLeft: AlignStartVertical, alignTop: AlignStartHorizontal,
  alignCenter: AlignCenterVertical, alignMiddle: AlignCenterHorizontal,
};

export function SelectionActions(): React.JSX.Element | null {
  // Selection state
  const t = useTranslations("main.tools");
  const ids = useBoardStore((s) => s.selectedIds);
  const editing = useBoardStore((s) => s.currentElement !== null || s.activeTool !== "select");
  const grouped = useBoardStore((s) => {
    if (!ids.length) return false;
    const first = s.elements.find((el) => el.id === ids[0]);
    return Boolean(first?.groupId && s.elements.every((el) => !ids.includes(el.id) || el.groupId === first.groupId));
  });
  if (!ids.length || editing) return null;

  // Contextual actions
  const actions: BoardAction[] = ["duplicate"];
  if (grouped) actions.push("ungroup");
  else if (ids.length > 1) actions.push("group", "alignLeft", "alignCenter", "alignTop", "alignMiddle");
  actions.push("delete");

  return (
    <div dir="ltr" className="absolute start-1/2 top-14 z-20 flex -translate-x-1/2 gap-1 rounded-xl border bg-card p-1 shadow-md md:top-24">
      {actions.map((action) => {
        const Icon = ICONS[action];
        return (
          <Button key={action} size="icon-sm" variant="ghost" title={t(action)} aria-label={t(action)}
            onClick={() => runAction(action)}>
            <Icon className={action === "delete" ? "text-destructive" : ""} />
          </Button>
        );
      })}
    </div>
  );
}
