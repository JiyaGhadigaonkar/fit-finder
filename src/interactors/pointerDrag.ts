/**
 * pointerDrag.ts: the hand-written drag interactor.
 *
 * Layer:    input
 * Role:     startDrag() listens on `window` (not the element), so a fast drag can't escape the object.
 *           It is a tiny state machine: pointer down (caller) -> move -> up/cancel. clientToSvg() converts
 *           browser coordinates into the SVG canvas's own coordinates. No drag-and-drop library is used.
 * Uses:     browser pointer events
 * Used by:  App.tsx (tray drags), components/Canvas.tsx (move + resize)
 * Class:    'dragging needs focus dispatch'; finite state machine controllers
 */

export interface DragHandlers {
  onMove: (clientX: number, clientY: number) => void;
  onEnd: (clientX: number, clientY: number) => void;
}

export function startDrag(h: DragHandlers): void {
  const move = (e: PointerEvent) => h.onMove(e.clientX, e.clientY);
  const up = (e: PointerEvent) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    h.onEnd(e.clientX, e.clientY);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}

/** Convert browser (client) coordinates to an SVG's own coordinate space. */
export function clientToSvg(svg: SVGSVGElement, cx: number, cy: number): { x: number; y: number } {
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

 