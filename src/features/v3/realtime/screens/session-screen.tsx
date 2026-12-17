"use client";

import React, { useEffect, useRef, useState } from "react";
import { Clock, Loader, AlertTriangle, Radio } from "lucide-react";
import { Link, useRouter } from "@/src/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/src/shared/lib/utils";

import { useRealtimeSession } from "../hooks/use-realtime-session";
import { useRealtimeChannel } from "../hooks/use-realtime-channel";
import { useRealtimePresence } from "../hooks/use-realtime-presence";
import { useRealtimeBoard } from "../hooks/use-realtime-board";
import { useEndRealtimeSession } from "../hooks/use-end-realtime-session";
import { RemoteCursorLayer } from "../components/remote-cursor-layer";
import { SessionHeader } from "../components/session-header";
import { JoinSessionDialog } from "../components/join-session-dialog";
import {
  getParticipantIdentity,
  saveParticipantIdentity,
  type ParticipantIdentity,
} from "../lib/participant-identity";

import { CanvasSvgLayer } from "@/src/features/v1/components/canvas-svg-layer";
import { SelectionOverlay } from "@/src/features/v1/components/selection-overlay";
import {
  TextEditorOverlay,
  type TextEditorHandle,
} from "@/src/features/v1/components/text-editor-overlay";
import ZoomUndoButtons from "@/src/features/v1/components/zoom-undo-buttons";
import Tools from "@/src/features/v1/components/tools";
import SideDropDown from "@/src/features/v1/components/side-drop-down";
import { useCanvasTransform } from "@/src/features/v1/hooks/use-canvas-transform";
import { useKeyboardShortcuts } from "@/src/features/v1/hooks/use-keyboard-shortcuts";
import { SelectionActions } from "@/src/features/v1/components/selection-actions";
import { usePointerEvents } from "@/src/features/v1/hooks/use-pointer-events";
import { useBoardStore } from "@/src/features/v1/store/board-store";
import { gridStyleMap } from "@/src/features/v1/constants/grid.constant";
import { StylePanel } from "@/src/features/v1/components/style-panel";
import { ElementRenderer } from "@/src/features/v1/components/element-renderer";
import { LegalModal } from "@/src/shared/components/legal-modal";

export interface SessionScreenProps {
  token: string;
}

/** Format remaining milliseconds to MM:SS */
function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function SessionScreen({ token }: { token: string }) {
  // Translation
  const locale = useLocale();
  const t = useTranslations("main.session");

  // Navigation
  const router = useRouter();

  const svgRef = useRef<SVGSVGElement | null>(null);
  const exportContainerRef = useRef<HTMLDivElement | null>(null);
  const textEditorRef = useRef<TextEditorHandle>(null);

  const [textPlacement, setTextPlacement] = useState<[number, number] | null>(
    null,
  );
  const [sessionEnded, setSessionEnded] = useState(false);
  const [participant, setParticipant] = useState<ParticipantIdentity | null>(
    () => getParticipantIdentity(token),
  );

  // 1. Session Query (TanStack Query)
  const {
    data: sessionData,
    isPending,
    isError,
    error,
  } = useRealtimeSession(
    token,
    participant?.participantId ?? null,
    participant?.name ?? null,
  );

  const boardId = sessionData?.boardId ?? "";
  const sessionId = sessionData?.sessionId ?? "";
  const boardSnapshot = sessionData?.board;

  const isOwner = sessionData?.isOwner ?? false;

  // 2. Realtime Channel Lifecycle
  const {
    status: channelStatus,
    channel,
    participantId,
    disconnect,
    registerPresenceListener,
    registerBroadcastListener,
  } = useRealtimeChannel(
    boardId,
    participant?.participantId ?? "",
    Boolean(sessionData && !sessionEnded),
  );

  // 3. Realtime Presence & Remote Cursors
  const {
    remoteParticipants,
    participantCount,
    currentParticipant,
    updateCursor,
    clearCursor,
  } = useRealtimePresence({
    channel,
    boardId,
    registerPresenceListener,
    registerBroadcastListener,
    participantId: participant?.participantId ?? "",
    color: sessionData?.participantColor ?? "#EF4444",
    isOwner,
    name: participant?.name,
    enabled: Boolean(channel),
    isSubscribed: channelStatus === "SUBSCRIBED",
  });

  // 4. Realtime Board Sync (Broadcast)
  const {
    loadInitialSnapshot,
    broadcastDrawingEnd,
    broadcastDrawingStream,
    broadcastEndSession,
    remoteDrawingElements,
  } = useRealtimeBoard({
    channel,
    registerBroadcastListener,
    boardId,
    sessionId,
    participantId,
    token,
    onSessionEnded: () => setSessionEnded(true),
    enabled: Boolean(channel) && !sessionEnded,
  });

  // 5. End Session Mutation
  const { mutate: endSessionMutation, isPending: isEndingSession } =
    useEndRealtimeSession();

  const handleEndSession = () => {
    if (!sessionId) return;
    endSessionMutation(sessionId, {
      onSuccess: async () => {
        await broadcastEndSession(sessionId);
        setSessionEnded(true);
      },
      onError: (err) => {
        console.error("Failed to end session:", err);
      },
    });
  };

  // 6. Canvas Transforms & Controls
  const {
    isPanning,
    zoom,
    viewportGroupRef,
    screenToCanvas,
    getViewportCenter,
    getScale,
    subscribe,
    getTransformSnapshot,
  } = useCanvasTransform();

  const activeTool = useBoardStore((state) => state.activeTool);
  useKeyboardShortcuts();

  // 7. Pointer Events for Board Interaction
  const { marquee, pointerEventsProps } = usePointerEvents(
    svgRef,
    (point) => {
      textEditorRef.current?.commitPending();
      setTextPlacement(point);
    },
    screenToCanvas,
  );

  // Intercept pointer move on canvas to update local cursor in Presence
  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    pointerEventsProps.onPointerMove(e);

    const svg = svgRef.current;
    if (svg) {
      const rect = svg.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const { x, y } = screenToCanvas(screenX, screenY);
      updateCursor(x, y, activeTool === "laser" || undefined);
    }
  };

  const handleCanvasPointerLeave = () => {
    clearCursor();
  };

  // 8. Safely load initial board snapshot into Zustand once on mount
  const hasLoadedSnapshotRef = useRef(false);
  useEffect(() => {
    if (!boardSnapshot?.elements || hasLoadedSnapshotRef.current) return;
    hasLoadedSnapshotRef.current = true;
    loadInitialSnapshot(boardSnapshot.elements);
  }, [boardSnapshot, loadInitialSnapshot]);

  // Stream the in-progress local drawing at a bounded frame rate.
  useEffect(() => {
    let lastElementId: string | null = null;
    let lastSentAt = 0;
    let frameId: number | null = null;
    let pendingElement: ReturnType<
      typeof useBoardStore.getState
    >["currentElement"] = null;

    const flush = () => {
      frameId = null;
      const element = pendingElement;
      if (!element) return;

      const now = performance.now();
      if (now - lastSentAt < 35) {
        frameId = requestAnimationFrame(flush);
        return;
      }

      broadcastDrawingStream(element);
      lastSentAt = now;
    };

    const unsubscribe = useBoardStore.subscribe((state, previous) => {
      if (state.currentElement === previous.currentElement) return;
      const element = state.currentElement;
      if (!element && lastElementId) {
        broadcastDrawingEnd(lastElementId);
        lastElementId = null;
        pendingElement = null;
        return;
      }

      if (!element) return;
      lastElementId = element.id;
      pendingElement = element;
      if (frameId === null) frameId = requestAnimationFrame(flush);
    });

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      unsubscribe();
    };
  }, [broadcastDrawingEnd, broadcastDrawingStream]);

  // 9. Persist the session-only snapshot without affecting Broadcast operations (owner only).
  useEffect(() => {
    if (!isOwner || sessionEnded) return;

    let saveTimer: ReturnType<typeof setTimeout> | undefined;
    let dirty = false;
    let saving = false;
    let disposed = false;
    let retries = 0;
    let latest = useBoardStore.getState();

    const save = async (): Promise<void> => {
      clearTimeout(saveTimer);
      saveTimer = undefined;
      if (!dirty || saving) return;
      saving = true;
      dirty = false;
      const state = latest;
      try {
        const response = await fetch(`/api/realtime/session/${encodeURIComponent(token)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            board: {
              elements: state.elements,
              backgroundColor: state.backgroundColor,
              backgroundGrid: state.backgroundGrid,
            },
          }),
        });
        if (response.ok) retries = 0;
        if (response.status >= 500 || response.status === 429) dirty = true;
        if (!response.ok) console.error("Snapshot save failed", response.status);
      } catch (error) {
        dirty = true;
        console.error("Failed to save temporary session snapshot:", error);
      } finally {
        saving = false;
        if (dirty && !disposed) {
          retries = Math.min(retries + 1, 5);
          saveTimer = setTimeout(save, 1500 * 2 ** retries);
        }
      }
    };

    const unsubscribe = useBoardStore.subscribe((state, previous) => {
      if (state.elements === previous.elements &&
          state.backgroundColor === previous.backgroundColor &&
          state.backgroundGrid === previous.backgroundGrid) return;
      latest = state;
      dirty = true;
      if (!saving) saveTimer ??= setTimeout(save, 1500);
    });

    window.addEventListener("pagehide", save);
    return () => {
      disposed = true;
      window.removeEventListener("pagehide", save);
      clearTimeout(saveTimer);
      unsubscribe();
      if (dirty && !saving && retries === 0) void save();
    };
  }, [isOwner, sessionEnded, token]);

  // Stop the snapshot subscription before clearing local session state.
  useEffect(() => () => {
    hasLoadedSnapshotRef.current = false;
    useBoardStore.getState().resetBoard();
  }, []);

  // 10. Countdown Timer for UI
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!sessionData?.expiresAt) return;

    const updateTimer = () => {
      const remaining = sessionData.expiresAt - Date.now();
      setTimeLeft(remaining > 0 ? remaining : 0);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [sessionData?.expiresAt]);

  const isExpired = timeLeft !== null && timeLeft <= 0;

  useEffect(() => {
    if (!sessionEnded && !isExpired) return;
    disconnect();
    clearCursor();
  }, [sessionEnded, isExpired, disconnect, clearCursor]);

  // --- STATE: PARTICIPANT IDENTITY ---
  if (!participant) {
    return (
      <JoinSessionDialog
        open
        onClose={() => router.push("/")}
        onJoin={(name) => setParticipant(saveParticipantIdentity(token, name))}
      />
    );
  }

  // --- STATE: LOADING ---
  if (isPending) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
        <Loader className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          {t("joiningSession")}
        </p>
      </div>
    );
  }

  // --- STATE: SESSION ENDED ---
  if (sessionEnded) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-6 bg-background text-foreground p-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Radio className="size-12 opacity-50" />
        </div>
        <div className="text-center space-y-2 max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">
            {t("sessionEnded")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("sessionEndedDescription")}
          </p>
        </div>
        <Link
          href="/board"
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-white shadow hover:opacity-90 transition-all"
        >
          {t("returnToBoard")}
        </Link>
      </div>
    );
  }

  // --- STATE: EXPIRED ---
  if (isExpired) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-6 bg-background text-foreground p-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <Clock className="size-12 opacity-50" />
        </div>
        <div className="text-center space-y-2 max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">
            {t("sessionExpired")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("sessionExpiredDescription")}
          </p>
        </div>
        <Link
          href="/board"
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-white shadow hover:opacity-90 transition-all"
        >
          {t("returnToBoard")}
        </Link>
      </div>
    );
  }

  // --- STATE: ERROR (Invalid token / 404 / 410) ---
  if (isError) {
    const rawMessage = error?.message ?? t("unableToJoinSession");
    const errorCode = (error as Error & { code?: number })?.code;
    const isLinkExpired =
      rawMessage.toLowerCase().includes("expir") || errorCode === 410;

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-6 bg-background text-foreground p-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-muted">
          {isLinkExpired ? (
            <Clock className="h-12 w-12 text-muted-foreground" />
          ) : (
            <AlertTriangle className="h-12 w-12 text-muted-foreground" />
          )}
        </div>
        <div className="text-center space-y-2 max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">
            {isLinkExpired ? t("sessionExpired") : t("sessionUnavailable")}
          </h1>
          <p className="text-sm text-muted-foreground">{rawMessage}</p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-white shadow hover:opacity-90 transition-all"
        >
          {t("goToSketchly")}
        </Link>
      </div>
    );
  }

  const gridStyle = gridStyleMap[boardSnapshot?.backgroundGrid ?? "none"] ?? {};

  // --- STATE: ACTIVE COLLABORATION ---
  return (
    <main
      className={cn(
        "relative h-screen w-screen overflow-hidden",
        isPanning || activeTool === "hand"
          ? isPanning
            ? "cursor-grabbing"
            : "cursor-grab"
          : "cursor-default",
      )}
    >
      <h1 className="sr-only">
        {boardSnapshot?.name ?? t("collaborativeSession")}
      </h1>

      {/* 1. Realtime Session Header Toolbar */}
      <SessionHeader
        channelStatus={channelStatus}
        participantCount={participantCount}
        maxParticipants={sessionData?.maxParticipants ?? 5}
        participants={remoteParticipants}
        currentParticipant={currentParticipant}
        timeLeftFormatted={
          timeLeft !== null ? formatTimeRemaining(timeLeft) : null
        }
        isOwner={isOwner}
        joinToken={token}
        locale={locale}
        onEndSession={handleEndSession}
        isEndingSession={isEndingSession}
      />

      {/* 2. Isolated Remote Cursors Layer */}
      <RemoteCursorLayer
        participants={remoteParticipants}
        subscribe={subscribe}
        getTransformSnapshot={getTransformSnapshot}
      />

      {/* 3. Whiteboard Tools & Controls */}
      <Tools getViewportCenter={getViewportCenter} readonly={false} />

      <SideDropDown
        containerRef={exportContainerRef}
        backgroundColor={boardSnapshot?.backgroundColor}
        readonly={false}
      />

      {/* 4. Canvas & Interactive SVG Layer */}
      <div
        dir="ltr"
        className={cn(
          "w-full h-full touch-none",
          boardSnapshot?.backgroundColor,
        )}
        style={gridStyle}
        ref={exportContainerRef}
      >
        <TextEditorOverlay
          subscribe={subscribe}
          getTransformSnapshot={getTransformSnapshot}
          ref={textEditorRef}
          placement={textPlacement}
          onClose={() => setTextPlacement(null)}
        />

        <CanvasSvgLayer
          ref={svgRef}
          readonly={false}
          viewportGroupRef={viewportGroupRef}
          onPointerDown={pointerEventsProps.onPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={pointerEventsProps.onPointerUp}
          onPointerCancel={pointerEventsProps.onPointerCancel}
          onPointerLeave={handleCanvasPointerLeave}
        >
          {remoteDrawingElements.map((element) => (
            <ElementRenderer
              key={`remote-draft-${element.id}`}
              element={element}
            />
          ))}
          <SelectionOverlay getScale={getScale} />
          {marquee && <rect {...marquee} fill="var(--primary)" fillOpacity={0.09}
            stroke="var(--primary)" vectorEffect="non-scaling-stroke" pointerEvents="none" />}
        </CanvasSvgLayer>

        <SelectionActions />
        <ZoomUndoButtons
          zoom={zoom} session
          subscribe={subscribe}
          getTransformSnapshot={getTransformSnapshot}
        />

        <StylePanel />
      </div>
      <LegalModal className="bottom-16 right-3 sm:bottom-18 sm:right-4" />
    </main>
  );
}
