"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { PresenceState } from "./use-realtime-channel";
import type {
  BroadcastEvent,
  BroadcastListener,
} from "./use-realtime-channel";
import type {
  CursorMovePayload,
  CursorPosition,
  ParticipantPresence,
} from "../types/realtime-collaboration.types";
import {
  cursorMoveEventSchema,
  participantPresenceSchema,
} from "../schema/realtime-collaboration.schema";
import { useBoardStore } from "@/src/features/v1/store/board-store";

export const PARTICIPANT_COLORS = [
  "#EF4444", // Red
  "#3B82F6", // Blue
  "#22C55E", // Green
  "#A855F7", // Purple
  "#F97316", // Orange
] as const;

/** Deterministic stable color per participantId */
export function getParticipantColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % PARTICIPANT_COLORS.length;
  return PARTICIPANT_COLORS[index];
}

/** Prunes departed participant keys from the remote cursor map */
export function pruneRemoteCursorMap(
  current: Record<string, CursorPosition | null>,
  activeParticipantIds: Record<string, unknown>,
): Record<string, CursorPosition | null> {
  const currentKeys = Object.keys(current);
  if (currentKeys.length === 0) return current;

  let changed = false;
  const next: Record<string, CursorPosition | null> = {};

  for (const key of currentKeys) {
    if (Object.prototype.hasOwnProperty.call(activeParticipantIds, key)) {
      Object.defineProperty(next, key, {
        value: current[key],
        enumerable: true,
        writable: true,
        configurable: true,
      });
    } else {
      changed = true;
    }
  }

  return changed ? next : current;
}

/** Validates incoming presence payloads and preserves special keys without prototype mutation */
export function buildValidPresenceMap(
  state: PresenceState,
): Record<string, ParticipantPresence[]> {
  const validPresenceMap: Record<string, ParticipantPresence[]> = {};

  for (const [key, presences] of Object.entries(state)) {
    if (!Array.isArray(presences)) continue;
    const validPresences: ParticipantPresence[] = [];

    for (const presence of presences) {
      const parsed = participantPresenceSchema.safeParse(presence);
      if (!parsed.success) {
        console.error(
          "[Sketchly Presence] Invalid presence payload:",
          parsed.error,
        );
        continue;
      }

      validPresences.push(parsed.data);
    }

    if (validPresences.length > 0) {
      Object.defineProperty(validPresenceMap, key, {
        value: validPresences,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }

  return validPresenceMap;
}

export interface FlushPresenceCursorOptions {
  channel: Pick<RealtimeChannel, "send"> | null;
  enabled: boolean;
  isSubscribed: boolean;
  boardId: string;
  participantId: string;
  now: number;
  rafIdRef: { current: number | null };
  latestCursorRef: { current: CursorPosition | null };
  lastBroadcastCursorRef: { current: CursorPosition | null };
  lastBroadcastTimeRef: { current: number };
  scheduleFrame: (callback: () => void) => number;
  onScheduleNextFrame: () => void;
}

/** Flushes a queued presence cursor frame and ensures rafIdRef is reset on early exit or completion */
export function flushPresenceCursorFrame({
  channel,
  enabled,
  isSubscribed,
  boardId,
  participantId,
  now,
  rafIdRef,
  latestCursorRef,
  lastBroadcastCursorRef,
  lastBroadcastTimeRef,
  scheduleFrame,
  onScheduleNextFrame,
}: FlushPresenceCursorOptions): boolean {
  if (!channel || !enabled || !isSubscribed) {
    rafIdRef.current = null;
    return false;
  }

  // Throttle to ~35ms (~28 updates/sec)
  if (now - lastBroadcastTimeRef.current < 35) {
    rafIdRef.current = scheduleFrame(onScheduleNextFrame);
    return false;
  }

  const latest = latestCursorRef.current;
  const last = lastBroadcastCursorRef.current;

  const hasChanged =
    (latest === null && last !== null) ||
    (latest !== null && last === null) ||
    (latest !== null &&
      last !== null &&
      (latest.x !== last.x || latest.y !== last.y || latest.laser !== last.laser));

  if (hasChanged) {
    const payload: CursorMovePayload = {
      participantId,
      boardId,
      timestamp: Date.now(),
      cursor: latest,
    };

    lastBroadcastCursorRef.current = latest;
    lastBroadcastTimeRef.current = now;

    void channel.send({
      type: "broadcast",
      event: "cursor:move",
      payload,
    });
  }

  rafIdRef.current = null;
  return hasChanged;
}

/** Cancels any pending presence cursor animation frame and clears the handle */
export function cancelScheduledCursorFrame(
  rafIdRef: { current: number | null },
  cancelFrame: (id: number) => void = (id) => cancelAnimationFrame(id),
): void {
  if (rafIdRef.current !== null) {
    cancelFrame(rafIdRef.current);
    rafIdRef.current = null;
  }
}

interface UseRealtimePresenceOptions {
  channel: RealtimeChannel | null;
  boardId: string;
  registerPresenceListener: (
    listener: (state: PresenceState) => void,
  ) => () => void;
  registerBroadcastListener: (
    event: BroadcastEvent,
    listener: BroadcastListener,
  ) => () => void;
  participantId: string;
  color: string;
  isOwner?: boolean;
  name?: string;
  enabled?: boolean;
  isSubscribed: boolean;
}

export function useRealtimePresence({
  channel,
  boardId,
  registerPresenceListener,
  registerBroadcastListener,
  participantId,
  color,
  isOwner = false,
  name,
  enabled = true,
  isSubscribed,
}: UseRealtimePresenceOptions) {
  const [presenceMap, setPresenceMap] = useState<
    Record<string, ParticipantPresence[]>
  >({});
  const [remoteCursorMap, setRemoteCursorMap] = useState<
    Record<string, CursorPosition | null>
  >({});

  const [joinedAt] = useState(() => Date.now());
  const strokeColor = useBoardStore((state) => state.strokeColor);
  const strokeWidth = useBoardStore((state) => state.strokeWidth);

  // Local cursor state for rAF throttling
  const latestCursorRef = useRef<CursorPosition | null>(null);
  const lastBroadcastCursorRef = useRef<CursorPosition | null>(null);
  const lastBroadcastTimeRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const flushCursorUpdateRef = useRef<() => void>(() => undefined);

  // Current presence payload
  const currentPresence = useMemo<ParticipantPresence>(
    () => ({
      participantId,
      color,
      cursor: null,
      joinedAt,
      name: name || (isOwner ? "Owner" : "Guest"),
      isOwner,
      style: { strokeColor, strokeWidth },
    }),
    [participantId, color, joinedAt, name, isOwner, strokeColor, strokeWidth],
  );

  // Presence
  useEffect(() => {
    if (!channel || !enabled) return;

    const unregisterPresenceListener = registerPresenceListener((state) => {
      const validPresenceMap = buildValidPresenceMap(state);

      setPresenceMap(validPresenceMap);
      setRemoteCursorMap((current) =>
        pruneRemoteCursorMap(current, validPresenceMap),
      );
    });

    return () => {
      unregisterPresenceListener();
      channel.untrack().catch(() => {});
    };
  }, [channel, enabled, registerPresenceListener]);

  useEffect(() => {
    if (!channel || !enabled || !isSubscribed) return;

    channel.track(currentPresence).catch((err) => {
      console.error("[Sketchly Presence] Initial track failed:", err);
    });
  }, [channel, enabled, isSubscribed, currentPresence]);

  // 2. Throttled cursor broadcasting using requestAnimationFrame (~25-30 fps)
  const flushCursorUpdate = useCallback(() => {
    flushPresenceCursorFrame({
      channel,
      enabled,
      isSubscribed,
      boardId,
      participantId,
      now: performance.now(),
      rafIdRef,
      latestCursorRef,
      lastBroadcastCursorRef,
      lastBroadcastTimeRef,
      scheduleFrame: (callback) => requestAnimationFrame(callback),
      onScheduleNextFrame: () => flushCursorUpdateRef.current(),
    });
  }, [boardId, channel, enabled, isSubscribed, participantId]);

  useEffect(() => {
    flushCursorUpdateRef.current = flushCursorUpdate;
  }, [flushCursorUpdate]);

  // Receive cursor movement separately from Presence so frequent pointer updates
  // never flood the online-participant state.
  useEffect(() => {
    if (!enabled) return;

    return registerBroadcastListener("cursor:move", (payload: unknown) => {
      const parsed = cursorMoveEventSchema.safeParse(payload);
      if (!parsed.success) return;

      const data = parsed.data;
      if (data.boardId !== boardId || data.participantId === participantId) return;

      setRemoteCursorMap((current) => ({
        ...current,
        [data.participantId]: data.cursor,
      }));
    });
  }, [boardId, enabled, participantId, registerBroadcastListener]);

  const updateCursor = useCallback((worldX: number, worldY: number, laser?: boolean) => {
    latestCursorRef.current = { x: Math.round(worldX), y: Math.round(worldY), laser };

    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() =>
        flushCursorUpdateRef.current(),
      );
    }
  }, []);

  const clearCursor = useCallback(() => {
    latestCursorRef.current = null;
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() =>
        flushCursorUpdateRef.current(),
      );
    }
  }, []);

  // Cleanup rAF on unmount
  useEffect(() => {
    return () => {
      cancelScheduledCursorFrame(rafIdRef);
    };
  }, []);

  // 3. Derived remote participants (excluding current participant)
  const remoteParticipants = useMemo(() => {
    const list: ParticipantPresence[] = [];
    for (const [key, presences] of Object.entries(presenceMap)) {
      if (key !== participantId && presences && presences.length > 0) {
        // Use the latest presence entry
        const presence = presences[presences.length - 1];
        const remoteCursor = Object.prototype.hasOwnProperty.call(
          remoteCursorMap,
          presence.participantId,
        )
          ? remoteCursorMap[presence.participantId]
          : undefined;
        list.push({
          ...presence,
          cursor: remoteCursor ?? presence.cursor,
        });
      }
    }
    return list;
  }, [presenceMap, participantId, remoteCursorMap]);

  // Total connected participants count (including self)
  const participantCount = useMemo(() => {
    return Math.max(1, Object.keys(presenceMap).length);
  }, [presenceMap]);

  return {
    remoteParticipants,
    participantCount,
    currentParticipant: currentPresence,
    updateCursor,
    clearCursor,
  };
}
