"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import type { StickyElement } from "../schema/share.schema";
import { commitStickyDraft } from "../lib/sticky";
import { useBoardStore } from "../store/board-store";

interface StickyPaperProps {
  note: StickyElement;
  editing?: boolean;
}

export function StickyPaper({ note, editing }: StickyPaperProps): React.JSX.Element {
  // Translation
  const t = useTranslations("main.tools");

  // Remember whether this was an edit even if a collaborator deletes the note.
  const existing = useRef(editing && useBoardStore.getState().elements.some((el) => el.id === note.id));
  const content = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Focus and place caret at the end when entering edit mode.
  useEffect(() => {
    if (!editing) return;
    const editor = textareaRef.current;
    if (!editor) return;
    editor.focus();
    const len = editor.value.length;
    editor.setSelectionRange(len, len);
  }, [editing]);

  // Commit once, keeping remote changes to the position and style.
  function finish(action: "save" | "cancel"): void {
    commitStickyDraft(action, existing.current);
  }

  // Use the viewport transform for both the editor and the saved paper.
  const { x, y, width, height, fontSize, color, fillColor } = note;
  const paper = "size-full rounded-sm p-4 text-center font-sans font-medium leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]";

  // Keep the complete note visible after resizing or changing the font.
  useLayoutEffect(() => {
    const node = content.current;
    if (!node) return;
    node.style.fontSize = fontSize + "px";
    if (node.scrollHeight <= height) return;

    let low = 1;
    let high = fontSize;
    while (high - low > 1) {
      const size = Math.floor((low + high) / 2);
      node.style.fontSize = size + "px";
      if (node.scrollHeight > height) high = size;
      else low = size;
    }
    node.style.fontSize = low + "px";
  }, [editing, fontSize, height, width, note.text]);

  return (
    <g transform={`translate(${x} ${y})`} data-note-id={note.id}>
      <rect y={4} width={width} height={height} rx={4} opacity={0.12} />
      <rect width={width} height={height} rx={4} fill={fillColor} />
      <path d={`M0 0H${width}V12H0Z`} opacity={0.045} />
      <foreignObject width={width} height={height} style={{ color, fontSize }}>
        {editing ? (
          <textarea
            ref={textareaRef}
            autoFocus
            dir="auto"
            aria-label={t("sticky")}
            placeholder={t("writeNote")}
            value={note.text}
            className={paper + " block resize-none bg-transparent outline-none select-text touch-auto placeholder:text-current/60"}
            style={{ WebkitUserSelect: "text", userSelect: "text", fontSize }}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            onChange={({ currentTarget }) => {
              useBoardStore.getState().setCurrentElement({
                ...note,
                text: currentTarget.value,
                height: Math.max(height, currentTarget.scrollHeight),
              });
            }}
            onBlur={(event) => {
              if (event.relatedTarget instanceof Element && event.relatedTarget.closest("[data-note-style]")) {
                const editor = event.currentTarget;
                requestAnimationFrame(() => {
                  if (!document.querySelector("[data-note-style][role=dialog]")) editor.focus();
                });
                return;
              }
              finish("save");
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape") finish("cancel");
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) finish("save");
            }}
          />
        ) : (
          <div ref={content} dir="auto" className={paper + " overflow-hidden select-none"}>
            {note.text}
          </div>
        )}
      </foreignObject>
    </g>
  );
}
