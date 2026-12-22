/**
 * Canvas.tsx: the central SVG canvas.
 *
 * Layer:    view + input (controller for placed items)
 * Role:     Draws the backdrop, mannequin and every placed garment from Outfit state. Implements select,
 *           move, and 8-handle resizing: corners resize proportionally, edges change only width or height,
 *           and the opposite edge/corner stays fixed. It also draws the dotted fit-box guide.
 *           Snapping itself is decided in App via anchors.snapToBox; this file only reports the changes.
 * Uses:     Backdrop, Mannequin, Garment, anchors.ts, sizing.ts, pointerDrag.ts, catalog.ts
 * Used by:  App.tsx
 * Class:    springs (resize via allocate); affine transforms about the center; picking, handles only on the selected item
 */

import { forwardRef } from "react";
import type { Outfit, PlacedItem } from "../types";
import { byId } from "../catalog";
import { CANVAS_H, CANVAS_W, cornerDistance, isAligned, itemBox, targetBox } from "../anchors";
import { Backdrop } from "./Backdrop";
import { Mannequin } from "./Mannequin";
import { Garment } from "./Garment";
import { clientToSvg, startDrag } from "../interactors/pointerDrag";
import { allocate, garmentExtents } from "../sizing";

interface Props {
  outfit: Outfit;
  selectedUid: string | null;                                     // which item shows handles (UI state, not in history)
  onSelect: (uid: string | null) => void;
  onMove: (uid: string, x: number, y: number) => void;          // live preview while dragging
  onResize: (uid: string, patch: Partial<PlacedItem>) => void;  // live preview while resizing
  onMoveEnd: () => void;                                         // records one undo step (move or resize)
}

// Selection handle size (screen-ish units). Allowed size ranges live in sizing.ts.
const HANDLE = 10;
/** Show the guide box once a selected garment is within this corner distance of it. */
const GUIDE_DISTANCE = 70;

/** The 8 handles as (ax, ay): -1 = left/top edge, +1 = right/bottom edge, 0 = middle. */
const HANDLES: [number, number][] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const cursorFor = (ax: number, ay: number) =>
  ax && ay ? (ax === ay ? "nwse-resize" : "nesw-resize") : ax ? "ew-resize" : "ns-resize";
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const Canvas = forwardRef<SVGSVGElement, Props>(function Canvas({ outfit, selectedUid, onSelect, onMove, onResize, onMoveEnd }, ref) {
  /**
   * MOVE interaction: runs when the pointer is pressed on a placed garment.
   *
   * 1. Stop the event here, otherwise the canvas background would also see it as a click on
   *    "nothing" and deselect.
   * 2. Select the garment (selection is UI state, so this is not an undo step).
   * 3. Remember the grab offset (garment center minus pointer position) so the garment doesn't
   *    jump to be centered under the cursor.
   * 4. Hand over to startDrag(), which keeps delivering moves even if the pointer leaves the garment.
   *    Every move reports a new center position (App previews it and may snap it). On release,
   *    onMoveEnd() tells App to record the whole drag as ONE undo step.
   */
  const beginMove = (uid: string, e: React.PointerEvent) => {
    e.stopPropagation();
    onSelect(uid);
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const item = outfit.items.find((i) => i.uid === uid)!;
    const start = clientToSvg(svg, e.clientX, e.clientY);
    const dx = item.x - start.x, dy = item.y - start.y;
    startDrag({
      onMove: (cx, cy) => { const p = clientToSvg(svg, cx, cy); onMove(uid, p.x + dx, p.y + dy); },
      onEnd: () => onMoveEnd(),
    });
  };

  /**
   * RESIZE interaction: runs when one of the 8 selection handles is pressed.
   *
   * @param uid  which placed garment is being resized
   * @param ax   -1 = a left handle, +1 = a right handle, 0 = the middle of the top/bottom edge
   * @param ay   -1 = a top handle, +1 = a bottom handle, 0 = the middle of the left/right edge
   *
   * Which handle was grabbed picks one of three behaviors:
   *   - corner (ax and ay both nonzero): resize proportionally (the aspect ratio is kept)
   *   - left/right edge (only ax):       change the WIDTH only
   *   - top/bottom edge (only ay):       change the HEIGHT only
   * In every case the OPPOSITE side or corner stays fixed, so the garment grows out of the side
   * you drag, and the new size is clamped to the garment's min/max (sizing.ts).
   *
   * The result is reported to App as a patch { scale, sy, x, y }:
   *   scale = uniform scale, which sets the width (width  = def.width  * scale)
   *   sy    = extra vertical stretch   (height = def.height * scale * sy)
   *   x, y  = the new CENTER of the garment
   * App merges the patch, may snap the result to the mannequin (see updateItem), and shows it live.
   * The drag is recorded as ONE undo step when the pointer is released (onMoveEnd).
   */
  const beginResize = (uid: string, ax: number, ay: number, e: React.PointerEvent) => {
    e.stopPropagation(); // don't also start a move
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const item = outfit.items.find((i) => i.uid === uid)!;
    const def = byId(item.garmentId);
    // How small / large this garment may become on each axis (its spring range).
    const { w: wExt, h: hExt } = garmentExtents(def); // min/natural/max the garment can be stretched to
    const b = itemBox(item, def);                 // the garment's box when the drag began
    const w0 = b.x1 - b.x0, h0 = b.y1 - b.y0;     // its starting width and height
    // The side opposite the dragged handle stays where it is: (fx, fy) is that fixed edge/corner.
    // Dragging a right handle (ax > 0) keeps the LEFT edge fixed, and so on.
    const fx = ax > 0 ? b.x0 : b.x1;
    const fy = ay > 0 ? b.y0 : b.y1;
    startDrag({
      onMove: (cx, cy) => {
        const p = clientToSvg(svg, cx, cy);    // pointer position in canvas coordinates
        // Start from the garment as it was, then overwrite whatever this handle changes.
        let { scale, sy, x, y } = item;
        if (ax !== 0 && ay !== 0) {
          // CORNER, proportional. dx, dy = how far the pointer is from the fixed corner, measured in
          // the direction the handle points (so dragging outward is positive). Projecting (dx, dy) onto
          // the box's diagonal (w0, h0) gives ONE factor f = "how many times the original size".
          // f is clamped so BOTH width and height stay within their min/max.
          const dx = (p.x - fx) * ax, dy = (p.y - fy) * ay;
          const f = clamp((dx * w0 + dy * h0) / (w0 * w0 + h0 * h0),
                          Math.max(wExt.min / w0, hExt.min / h0), Math.min(wExt.max / w0, hExt.max / h0));
          scale = item.scale * f;              // width and height both grow by f (sy is unchanged)
          x = fx + (ax * w0 * f) / 2;          // new center = fixed corner + half the new size,
          y = fy + (ay * h0 * f) / 2;          // in the direction the handle points
        } else if (ax !== 0) {
          // LEFT/RIGHT EDGE, width only. The wanted width is the distance from the fixed edge to the
          // pointer; allocate() clamps it to the garment's range. Width comes from `scale`, but height
          // also depends on `scale`, so `sy` is counter-adjusted to keep the height exactly as it was.
          const newW = allocate(wExt, (p.x - fx) * ax);
          scale = newW / def.width;
          sy = h0 / (def.height * scale);
          x = fx + (ax * newW) / 2;            // center sits halfway between the fixed edge and the new edge
        } else {
          // TOP/BOTTOM EDGE, height only. Same idea: the wanted height is the distance from the fixed
          // edge to the pointer, clamped. Only the vertical stretch `sy` changes, so the width is untouched.
          const newH = allocate(hExt, (p.y - fy) * ay);
          sy = newH / (def.height * item.scale);
          y = fy + (ay * newH) / 2;
        }
        onResize(uid, { scale, sy, x, y });   // report the live result to App
      },
      onEnd: () => onMoveEnd(),
    });
  };

  return (
    <svg ref={ref} className="canvas" viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
         onPointerDown={() => onSelect(null)}>
      <Backdrop />
      <Mannequin body={outfit.body} />
      {outfit.items.map((it) => {
        const def = byId(it.garmentId);
        const selected = it.uid === selectedUid;
        const tb = targetBox(def, outfit.body);
        // Show the guide when attached, aligned in place, or close to fitting.
        const near = selected && (it.attached || isAligned(it, def, outfit.body)
                                  || cornerDistance(itemBox(it, def), tb) < GUIDE_DISTANCE);
        return (
          <g key={it.uid}>
            <g className="placed"
               transform={`translate(${it.x} ${it.y}) rotate(${it.rotation}) scale(${it.scale} ${it.scale * it.sy}) translate(${-def.width / 2} ${-def.height / 2})`}
               onPointerDown={(e) => beginMove(it.uid, e)}>
              <Garment def={def} color={it.color} pattern={it.pattern} uid={it.uid} />
              {selected && (
                <>
                  <rect className="sel" width={def.width} height={def.height} />
                  {/* 8 handles; sizes divided by the scale so they stay constant on screen. */}
                  {HANDLES.map(([ax, ay]) => (
                    <rect key={`${ax}${ay}`} className="handle" style={{ cursor: cursorFor(ax, ay) }}
                          x={(def.width * (ax + 1)) / 2 - HANDLE / 2 / it.scale}
                          y={(def.height * (ay + 1)) / 2 - HANDLE / 2 / (it.scale * it.sy)}
                          width={HANDLE / it.scale} height={HANDLE / (it.scale * it.sy)}
                          onPointerDown={(e) => beginResize(it.uid, ax, ay, e)} />
                  ))}
                </>
              )}
            </g>
            {/* Guide: the mannequin region this garment fits (solid once attached); drawn on top so it stays visible. */}
            {near && <rect className={it.attached ? "guide attached" : "guide"}
                           x={tb.x0} y={tb.y0} width={tb.x1 - tb.x0} height={tb.y1 - tb.y0} pointerEvents="none" />}
          </g>
        );
      })}
    </svg>
  );
});
