import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { useBoardStore } from "@/src/features/v1/store/board-store";
import type { Element, Point } from "@/src/features/v1/types/element.types";
import {
  cleanupPointerInteraction,
  completePointerUp,
  type PointerInteractionRefs,
} from "@/src/features/v1/hooks/use-pointer-events";
import {
  cleanupSelectionResize,
  type SelectionResizeRefs,
} from "@/src/features/v1/components/selection-overlay";
import {
  buildValidPresenceMap,
  cancelScheduledCursorFrame,
  flushPresenceCursorFrame,
  pruneRemoteCursorMap,
} from "@/src/features/v3/realtime/hooks/use-realtime-presence";
import {
  clearCopyFeedbackTimer,
  copyTextWithFeedback,
} from "@/src/features/v3/realtime/lib/copy-feedback";
import {
  createOwnerCapability,
  isOwnerCapabilityValid,
} from "@/src/features/v3/realtime/api/owner-capability";

function createTestRectangle(id: string): Element {
  return {
    id,
    type: "rectangle",
    x: 10,
    y: 20,
    width: 100,
    height: 80,
    strokeColor: "#000000",
    fillColor: "transparent",
    strokeWidth: 2,
  };
}

function createPointerRefs(): PointerInteractionRefs {
  return {
    isPointerDownRef: { current: false },
    rafIdRef: { current: null },
    pendingPointRef: { current: null },
    startPointRef: { current: null },
    freehandPointsRef: { current: [] },
    dragOffsetsRef: { current: [] },
    dragOriginRef: { current: null },
  };
}

describe("MEM-06: Board Store resetBoard & Temporal History Cleanup", () => {
  beforeEach(() => {
    useBoardStore.getState().resetBoard();
    useBoardStore.temporal.getState().resume();
  });

  afterEach(() => {
    useBoardStore.getState().resetBoard();
    useBoardStore.temporal.getState().resume();
  });

  it("clears elements, selection, currentElement, and all temporal past/future states", () => {
    const store = useBoardStore.getState();
    const el1 = createTestRectangle("rect-1");
    const el2 = createTestRectangle("rect-2");

    store.addElement(el1);
    store.addElement(el2);
    store.setSelectedIds([el1.id]);
    store.setCurrentElement(createTestRectangle("draft-1"));

    expect(useBoardStore.getState().elements).toHaveLength(2);
    expect(useBoardStore.getState().selectedIds).toEqual(["rect-1"]);
    expect(useBoardStore.getState().currentElement).not.toBeNull();
    expect(useBoardStore.temporal.getState().pastStates.length).toBeGreaterThan(0);

    // Trigger an undo so futureStates is also populated
    useBoardStore.temporal.getState().undo();
    expect(useBoardStore.temporal.getState().futureStates.length).toBeGreaterThan(0);

    useBoardStore.getState().resetBoard();

    const afterReset = useBoardStore.getState();
    const temporalAfterReset = useBoardStore.temporal.getState();

    expect(afterReset.elements).toEqual([]);
    expect(afterReset.currentElement).toBeNull();
    expect(afterReset.selectedIds).toEqual([]);
    expect(temporalAfterReset.pastStates).toEqual([]);
    expect(temporalAfterReset.futureStates).toEqual([]);

    // Undo after reset must not resurrect session elements
    temporalAfterReset.undo();
    expect(useBoardStore.getState().elements).toEqual([]);
  });

  it("clears temporal past and future states even if resetBoard is called while temporal is paused", () => {
    const store = useBoardStore.getState();
    store.addElement(createTestRectangle("rect-1"));
    store.addElement(createTestRectangle("rect-2"));
    useBoardStore.temporal.getState().undo();
    useBoardStore.temporal.getState().pause();

    expect(useBoardStore.temporal.getState().isTracking).toBe(false);
    expect(useBoardStore.temporal.getState().pastStates.length).toBeGreaterThan(0);
    expect(useBoardStore.temporal.getState().futureStates.length).toBeGreaterThan(0);

    store.resetBoard();

    expect(useBoardStore.getState().elements).toEqual([]);
    expect(useBoardStore.temporal.getState().pastStates).toEqual([]);
    expect(useBoardStore.temporal.getState().futureStates).toEqual([]);
  });
});

describe("MEM-01 & MEM-02: Pointer & Resize Cleanup Lifecycle", () => {
  beforeEach(() => {
    useBoardStore.getState().resetBoard();
    useBoardStore.temporal.getState().resume();
    useBoardStore.getState().setActiveTool("pen");
  });

  afterEach(() => {
    useBoardStore.getState().resetBoard();
    useBoardStore.temporal.getState().resume();
    vi.restoreAllMocks();
  });

  it("cleanupPointerInteraction cancels pending rAF, clears draft element, and resumes temporal history", () => {
    const refs = createPointerRefs();
    const cancelFrame = vi.fn();

    useBoardStore.temporal.getState().pause();
    expect(useBoardStore.temporal.getState().isTracking).toBe(false);

    refs.isPointerDownRef.current = true;
    refs.rafIdRef.current = 101;
    refs.pendingPointRef.current = [15, 25, 0.5];
    refs.startPointRef.current = [0, 0, 0.5];
    refs.freehandPointsRef.current = [[0, 0, 0.5]];
    useBoardStore.getState().setCurrentElement(createTestRectangle("draft-active"));

    cleanupPointerInteraction(refs, cancelFrame);

    expect(cancelFrame).toHaveBeenCalledWith(101);
    expect(refs.rafIdRef.current).toBeNull();
    expect(refs.pendingPointRef.current).toBeNull();
    expect(refs.isPointerDownRef.current).toBe(false);
    expect(refs.startPointRef.current).toBeNull();
    expect(refs.freehandPointsRef.current).toEqual([]);
    expect(useBoardStore.getState().currentElement).toBeNull();
    expect(useBoardStore.temporal.getState().isTracking).toBe(true);

    // Subsequent edits record into pastStates normally
    useBoardStore.getState().addElement(createTestRectangle("rect-after-cleanup"));
    expect(useBoardStore.temporal.getState().pastStates.length).toBeGreaterThan(0);
  });

  it.each(["diamond", "circle", "rectangle", "triangle"] as const)(
    "discards a flattened %s when the pointer is released",
    (type) => {
      const refs = createPointerRefs();
      refs.isPointerDownRef.current = true;
      const store = useBoardStore.getState();
      const addElement = vi.fn();
      store.setCurrentElement({
        id: "flat", type, x: 0, y: 0, width: 100, height: 0,
        fillColor: "transparent", strokeColor: "blue", strokeWidth: 2,
      });

      completePointerUp({ refs, addElement, processMove: vi.fn(), setCurrentElement: store.setCurrentElement });
      expect(addElement).not.toHaveBeenCalled();
      expect(useBoardStore.getState().currentElement).toBeNull();
    },
  );

  it("completePointerUp finishes cleanup and resumes temporal history even after mid-drag tool switch to text", () => {
    const refs = createPointerRefs();
    const cancelFrame = vi.fn();
    const releaseCapture = vi.fn();
    const processMove = vi.fn();
    const addElement = vi.fn((el: Element) =>
      useBoardStore.getState().addElement(el),
    );
    const setCurrentElement = vi.fn((el: Element | null) =>
      useBoardStore.getState().setCurrentElement(el),
    );

    const draftRect = createTestRectangle("draft-mid-switch");
    useBoardStore.temporal.getState().pause();
    useBoardStore.getState().setCurrentElement(draftRect);

    refs.isPointerDownRef.current = true;
    refs.rafIdRef.current = 303;
    const pendingPoint: Point = [110, 100, 0.5];
    refs.pendingPointRef.current = pendingPoint;
    refs.startPointRef.current = [10, 20, 0.5];

    // Switch activeTool to "text" mid-drag before pointerUp arrives
    useBoardStore.getState().setActiveTool("text");
    expect(useBoardStore.getState().activeTool).toBe("text");
    expect(useBoardStore.temporal.getState().isTracking).toBe(false);

    const completed = completePointerUp({
      refs,
      processMove,
      addElement,
      setCurrentElement,
      cancelFrame,
      releaseCapture,
    });

    expect(completed).toBe(true);
    expect(cancelFrame).toHaveBeenCalledWith(303);
    expect(refs.rafIdRef.current).toBeNull();
    expect(processMove).toHaveBeenCalledWith(pendingPoint);
    expect(refs.pendingPointRef.current).toBeNull();
    expect(releaseCapture).toHaveBeenCalledTimes(1);
    expect(addElement).toHaveBeenCalledWith(draftRect);
    expect(setCurrentElement).toHaveBeenCalledWith(null);
    expect(refs.isPointerDownRef.current).toBe(false);
    expect(useBoardStore.getState().currentElement).toBeNull();
    expect(useBoardStore.temporal.getState().isTracking).toBe(true);
  });

  it("cleanupSelectionResize cancels pending rAF, resets resize refs, and resumes temporal history", () => {
    const cancelFrame = vi.fn();
    const refs: SelectionResizeRefs = {
      resizeRef: {
        current: {
          id: "rect-1",
          handle: 4,
          startX: 100,
          startY: 100,
          startElementX: 10,
          startElementY: 20,
          startWidth: 100,
          startHeight: 80,
        },
      },
      rafIdRef: { current: 202 },
      pendingEventRef: { current: { clientX: 140, clientY: 160 } },
    };

    useBoardStore.temporal.getState().pause();
    expect(useBoardStore.temporal.getState().isTracking).toBe(false);

    cleanupSelectionResize(refs, cancelFrame);

    expect(cancelFrame).toHaveBeenCalledWith(202);
    expect(refs.rafIdRef.current).toBeNull();
    expect(refs.resizeRef.current).toBeNull();
    expect(refs.pendingEventRef.current).toBeNull();
    expect(useBoardStore.temporal.getState().isTracking).toBe(true);
  });
});

describe("MEM-04: Remote Cursor Map Pruning & Presence Map Safety", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes departed participant cursor entries while preserving active participants", () => {
    const current = {
      "user-1": { x: 100, y: 200 },
      "user-2": { x: 300, y: 400 },
      "user-3": null,
    };

    const activePresence = {
      "user-1": [{ participantId: "user-1" }],
      "user-3": [{ participantId: "user-3" }],
    };

    const pruned = pruneRemoteCursorMap(current, activePresence);

    expect(pruned).toEqual({
      "user-1": { x: 100, y: 200 },
      "user-3": null,
    });
    expect("user-2" in pruned).toBe(false);
  });

  it("preserves reference identity when no participants have departed", () => {
    const current = {
      "user-1": { x: 10, y: 20 },
    };
    const activePresence = {
      "user-1": [{ participantId: "user-1" }],
      "user-2": [{ participantId: "user-2" }],
    };

    const pruned = pruneRemoteCursorMap(current, activePresence);
    expect(pruned).toBe(current);
  });

  it("ignores inherited Object.prototype keys when checking active participants", () => {
    const current = {
      toString: { x: 1, y: 1 },
      "user-1": { x: 50, y: 60 },
    };
    const activePresence = {
      "user-1": [{ participantId: "user-1" }],
    };

    const pruned = pruneRemoteCursorMap(current, activePresence);
    expect(pruned).toEqual({
      "user-1": { x: 50, y: 60 },
    });
    expect(Object.prototype.hasOwnProperty.call(pruned, "toString")).toBe(false);
  });

  it("preserves __proto__ as an own property without mutating prototype when pruning departed keys", () => {
    const current: Record<string, { x: number; y: number } | null> = {
      ["__proto__"]: { x: 99, y: 88 },
      departed: { x: 1, y: 1 },
    };
    const activePresence: Record<string, unknown> = {
      ["__proto__"]: [{ participantId: "__proto__" }],
    };

    const pruned = pruneRemoteCursorMap(current, activePresence);

    expect(Object.getPrototypeOf(pruned)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(pruned, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(pruned, "__proto__")?.value).toEqual({
      x: 99,
      y: 88,
    });
    expect(Object.prototype.hasOwnProperty.call(pruned, "departed")).toBe(false);
  });

  it("buildValidPresenceMap preserves __proto__ safely without prototype mutation and drops invalid entries", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const validPresence = {
      participantId: "11111111-1111-4111-8111-111111111111",
      color: "#EF4444",
      cursor: { x: 12, y: 34 },
      joinedAt: 1000,
    };

    const rawState: Record<string, unknown[]> = {
      ["__proto__"]: [validPresence],
      bad: [{ invalid: true }],
    };

    const validMap = buildValidPresenceMap(rawState);

    expect(Object.getPrototypeOf(validMap)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(validMap, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(validMap, "__proto__")?.value).toEqual([
      validPresence,
    ]);
    expect(Object.prototype.hasOwnProperty.call(validMap, "bad")).toBe(false);
  });
});

describe("MEM-07: Shared Clipboard & Timer Lifecycle Cleanup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("replaces active timer on rapid copy and cancels pending timer on unmount via clearCopyFeedbackTimer", async () => {
    const isMountedRef = { current: true };
    const copyTimeoutRef: { current: ReturnType<typeof setTimeout> | null } = {
      current: null,
    };
    const onCopiedChange = vi.fn();
    const onSuccess = vi.fn();
    const onError = vi.fn();
    const writeText = vi.fn(async () => undefined);

    const firstResult = await copyTextWithFeedback({
      text: "https://example.com/session/1",
      writeText,
      isMountedRef,
      copyTimeoutRef,
      onCopiedChange,
      onSuccess,
      onError,
    });

    expect(firstResult).toBe(true);
    const firstTimer = copyTimeoutRef.current;
    expect(firstTimer).not.toBeNull();

    const secondResult = await copyTextWithFeedback({
      text: "https://example.com/session/2",
      writeText,
      isMountedRef,
      copyTimeoutRef,
      onCopiedChange,
      onSuccess,
      onError,
    });

    expect(secondResult).toBe(true);
    expect(copyTimeoutRef.current).not.toBeNull();
    expect(copyTimeoutRef.current).not.toBe(firstTimer);

    // Simulate component unmount cleanup
    isMountedRef.current = false;
    clearCopyFeedbackTimer(copyTimeoutRef);
    expect(copyTimeoutRef.current).toBeNull();

    vi.advanceTimersByTime(5000);
    expect(onCopiedChange).toHaveBeenCalledTimes(2);
    expect(onCopiedChange).not.toHaveBeenCalledWith(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it("does not update state, toast, or schedule timers if clipboard write resolves after unmount", async () => {
    let resolveWrite!: () => void;
    const writeText = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveWrite = resolve;
        }),
    );

    const isMountedRef = { current: true };
    const copyTimeoutRef: { current: ReturnType<typeof setTimeout> | null } = {
      current: null,
    };
    const onCopiedChange = vi.fn();
    const onSuccess = vi.fn();
    const onError = vi.fn();

    const copyPromise = copyTextWithFeedback({
      text: "https://example.com/session/async",
      writeText,
      isMountedRef,
      copyTimeoutRef,
      onCopiedChange,
      onSuccess,
      onError,
    });

    // Unmount before clipboard promise resolves
    isMountedRef.current = false;
    clearCopyFeedbackTimer(copyTimeoutRef);

    resolveWrite();
    const result = await copyPromise;

    vi.advanceTimersByTime(5000);
    expect(result).toBe(false);
    expect(onCopiedChange).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(copyTimeoutRef.current).toBeNull();
  });

  it("does not invoke error toast if clipboard write rejects after unmount", async () => {
    let rejectWrite!: (reason?: unknown) => void;
    const writeText = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectWrite = reject;
        }),
    );

    const isMountedRef = { current: true };
    const copyTimeoutRef: { current: ReturnType<typeof setTimeout> | null } = {
      current: null,
    };
    const onCopiedChange = vi.fn();
    const onSuccess = vi.fn();
    const onError = vi.fn();

    const copyPromise = copyTextWithFeedback({
      text: "https://example.com/session/reject",
      writeText,
      isMountedRef,
      copyTimeoutRef,
      onCopiedChange,
      onSuccess,
      onError,
    });

    isMountedRef.current = false;
    clearCopyFeedbackTimer(copyTimeoutRef);

    rejectWrite(new Error("Clipboard permission denied"));
    const result = await copyPromise;

    expect(result).toBe(false);
    expect(onCopiedChange).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(copyTimeoutRef.current).toBeNull();
  });
});

describe("MEM-03: Realtime Presence Cursor rAF Lifecycle", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resets rafIdRef to null on early return when channel is unsubscribed", () => {
    const send = vi.fn(async () => "ok" as const);
    const rafIdRef = { current: 11 as number | null };
    const latestCursorRef = { current: { x: 100, y: 200 } };
    const lastBroadcastCursorRef = { current: null };
    const lastBroadcastTimeRef = { current: 0 };
    const scheduleFrame = vi.fn(() => 12);
    const onScheduleNextFrame = vi.fn();

    const sent = flushPresenceCursorFrame({
      channel: { send },
      enabled: true,
      isSubscribed: false,
      boardId: "board-1",
      participantId: "participant-1",
      now: 100,
      rafIdRef,
      latestCursorRef,
      lastBroadcastCursorRef,
      lastBroadcastTimeRef,
      scheduleFrame,
      onScheduleNextFrame,
    });

    expect(sent).toBe(false);
    expect(rafIdRef.current).toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(scheduleFrame).not.toHaveBeenCalled();
  });

  it("reschedules throttled frames and cancels pending rAF handle on unmount", () => {
    const send = vi.fn(async () => "ok" as const);
    const rafIdRef = { current: 1 as number | null };
    const latestCursorRef = { current: { x: 40, y: 50 } };
    const lastBroadcastCursorRef = { current: null };
    const lastBroadcastTimeRef = { current: 1000 };
    const scheduleFrame = vi.fn(() => 99);
    const cancelFrame = vi.fn();
    const onScheduleNextFrame = vi.fn();

    // Within 35ms throttle window -> schedules next frame
    const sent = flushPresenceCursorFrame({
      channel: { send },
      enabled: true,
      isSubscribed: true,
      boardId: "board-1",
      participantId: "participant-1",
      now: 1010,
      rafIdRef,
      latestCursorRef,
      lastBroadcastCursorRef,
      lastBroadcastTimeRef,
      scheduleFrame,
      onScheduleNextFrame,
    });

    expect(sent).toBe(false);
    expect(scheduleFrame).toHaveBeenCalledWith(onScheduleNextFrame);
    expect(rafIdRef.current).toBe(99);
    expect(send).not.toHaveBeenCalled();

    // Unmount cancels queued frame and resets handle to null
    cancelScheduledCursorFrame(rafIdRef, cancelFrame);
    expect(cancelFrame).toHaveBeenCalledWith(99);
    expect(rafIdRef.current).toBeNull();
  });

  it("broadcasts cursor update and resets rafIdRef when subscribed and outside throttle window", () => {
    const send = vi.fn(async () => "ok" as const);
    const rafIdRef = { current: 77 as number | null };
    const latestCursorRef = { current: { x: 250, y: 350 } };
    const lastBroadcastCursorRef = {
      current: null as { x: number; y: number } | null,
    };
    const lastBroadcastTimeRef = { current: 100 };

    const sent = flushPresenceCursorFrame({
      channel: { send },
      enabled: true,
      isSubscribed: true,
      boardId: "board-1",
      participantId: "participant-1",
      now: 200,
      rafIdRef,
      latestCursorRef,
      lastBroadcastCursorRef,
      lastBroadcastTimeRef,
      scheduleFrame: vi.fn(() => 88),
      onScheduleNextFrame: vi.fn(),
    });

    expect(sent).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      type: "broadcast",
      event: "cursor:move",
      payload: expect.objectContaining({
        boardId: "board-1",
        participantId: "participant-1",
        cursor: { x: 250, y: 350 },
      }),
    });
    expect(lastBroadcastCursorRef.current).toEqual({ x: 250, y: 350 });
    expect(lastBroadcastTimeRef.current).toBe(200);
    expect(rafIdRef.current).toBeNull();
  });
});

describe("Capability Hardening: Hex Signature Validation", () => {
  const originalSecret = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-secret-key-for-hmac-signatures";
  });

  afterEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = originalSecret;
  });

  it("accepts valid 64-char hex HMAC signatures", () => {
    const sessionId = "session-hex-valid";
    const token = createOwnerCapability(sessionId);
    expect(token).toBeTruthy();
    expect(isOwnerCapabilityValid(token!, sessionId)).toBe(true);
  });

  it("rejects 64-char non-hex signatures without throwing RangeError", () => {
    const sessionId = "session-non-hex";
    const nonHexAlpha = `${sessionId}.${"z".repeat(64)}`;
    const nonHexPunct = `${sessionId}.${"!".repeat(64)}`;
    const nonHexMultibyte = `${sessionId}.${"é".repeat(64)}`;

    expect(() => isOwnerCapabilityValid(nonHexAlpha, sessionId)).not.toThrow();
    expect(isOwnerCapabilityValid(nonHexAlpha, sessionId)).toBe(false);

    expect(() => isOwnerCapabilityValid(nonHexPunct, sessionId)).not.toThrow();
    expect(isOwnerCapabilityValid(nonHexPunct, sessionId)).toBe(false);

    expect(() => isOwnerCapabilityValid(nonHexMultibyte, sessionId)).not.toThrow();
    expect(isOwnerCapabilityValid(nonHexMultibyte, sessionId)).toBe(false);
  });

  it("rejects wrong-length hex signatures cleanly", () => {
    const sessionId = "session-length-check";
    expect(isOwnerCapabilityValid(`${sessionId}.${"a".repeat(63)}`, sessionId)).toBe(false);
    expect(isOwnerCapabilityValid(`${sessionId}.${"a".repeat(65)}`, sessionId)).toBe(false);
    expect(isOwnerCapabilityValid(`${sessionId}.`, sessionId)).toBe(false);
  });
});
