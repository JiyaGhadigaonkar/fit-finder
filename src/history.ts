/**
 * history.ts: undo / redo as a reusable React hook.
 *
 * Layer:    model (state history)
 * Role:     Keeps a stack of past states, the present, and a stack of future states.
 *           commit() records a step and clears redo; preview() changes the live value without recording one
 *           (used mid-drag); endGesture() then records ONE step for the whole drag; undo()/redo() move between
 *           states. Only the last MAX_HISTORY steps are kept.
 * Uses:     React (useState, useRef, useCallback)
 * Used by:  App.tsx
 * Class:    undo/redo stacks, 'change records' strategy (every state is an immutable snapshot)
 */

import { useCallback, useRef, useState } from "react";

interface History<T> { past: T[]; present: T; future: T[] }

/** Undo stack depth: only the most recent steps are kept (class: "might only keep the last N"). */
export const MAX_HISTORY = 100;
/** Push onto the undo stack, dropping the oldest entry if it grows past MAX_HISTORY. */
const push = <T,>(past: T[], item: T): T[] => [...past, item].slice(-MAX_HISTORY);

export function useHistory<T>(initial: T) {
  const [h, setH] = useState<History<T>>({ past: [], present: initial, future: [] });
  const gestureStart = useRef<T | null>(null); // snapshot taken when a drag began

  /** Replace the present and push the old one onto the undo stack. */
  const commit = useCallback((fn: (cur: T) => T) => {
    setH((s) => ({ past: push(s.past, s.present), present: fn(s.present), future: [] }));
  }, []);

  /** Change the present without creating an undo step (mid-drag). */
  const preview = useCallback((fn: (cur: T) => T) => {
    setH((s) => {
      if (gestureStart.current === null) gestureStart.current = s.present;
      return { ...s, present: fn(s.present) };
    });
  }, []);

  /** Finish a drag: record one undo step if anything actually changed. */
  const endGesture = useCallback(() => {
    const start = gestureStart.current;
    gestureStart.current = null;
    if (start === null) return;
    setH((s) => (s.present === start ? s : { past: push(s.past, start), present: s.present, future: [] }));
  }, []);

  const undo = useCallback(() => setH((s) =>
    s.past.length === 0 ? s : {
      past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future],
    }), []);

  const redo = useCallback(() => setH((s) =>
    s.future.length === 0 ? s : {
      past: push(s.past, s.present), present: s.future[0], future: s.future.slice(1),
    }), []);

  return { state: h.present, commit, preview, endGesture, undo, redo,
           canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}
