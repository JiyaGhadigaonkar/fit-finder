/**
 * anchors.ts: mannequin geometry, fit boxes and snapping.
 *
 * Layer:    logic (pure functions, no UI)
 * Role:     Body landmarks and arm constants; the canvas size; targetBox() (the region a garment should
 *           cover for the current body shape); fitToBox(); and snapToBox(), the two-stage snap:
 *           a loose snap into place at any size, then a tight snap (attach) when the corners match.
 * Uses:     sizing.ts, types.ts
 * Used by:  App.tsx, components/Canvas.tsx, Mannequin.tsx, Backdrop.tsx, catalog.ts
 * Class:    snapping / 'gravity fields'; one-way constraint (attached garment = f(body))
 */

import type { BodyShape, GarmentDef, PlacedItem } from "./types";
import { allocate, garmentExtents } from "./sizing";

export const CANVAS_W = 400;
export const CANVAS_H = 790; // tall enough for the pedestal under a max-height mannequin
export const CX = CANVAS_W / 2; // the body's vertical center line

/** Canvas y of the pedestal's top surface. The mannequin's feet always rest here, so the
 *  figure grows upward from the pedestal when the height slider changes.
 *  To move the mannequin (and its clothes) up or down, change this one number. */
export const FLOOR_Y = 710;
/** The feet sit at 625 body units * height; shift the whole body so they land on FLOOR_Y. */
export const FEET_Y = 625;
/** Body landmarks in body units (multiplied by the height slider). The torso ends at HIP_Y and
 *  the legs start just above it (LEG_OVERLAP), so the figure has no big gaps or overlaps. */
export const SHOULDER_Y = 115;
export const HIP_Y = 312;
export const LEG_OVERLAP = 5;

/** Arm geometry in body units. Mannequin.tsx draws the arms from these numbers, and
 *  catalog.ts generates sleeve outlines from them, so sleeves always line up with the arms. */
export const ARM_ANGLE = 15;    // degrees outward from vertical
export const ARM_PIVOT_X = 49;  // distance from the center line to the shoulder pivot
export const ARM_PIVOT_Y = 122;
export const ARM_LEN = 190;     // at 15 degrees the hands end around the hip line / upper thigh
export const ARM_HALF = 11;     // half the arm's thickness
export const SLEEVE_HALF = 13;  // half the sleeve's thickness (slightly thicker than the arm)
export const bodyOffsetY = (height: number) => FLOOR_Y - FEET_Y * height;

/** Max distance (canvas units) any garment corner may be from its fit-box corner to snap. */
export const SNAP_CORNER = 18;
/** On drop from the tray, snap if the garment's center lands this close to the fit-box center. */
export const SNAP_DROP = 90;

export interface Box { x0: number; y0: number; x1: number; y1: number }

/** The mannequin region a garment should cover, for the current body proportions. */
export function targetBox(def: GarmentDef, b: BodyShape): Box {
  const { halfW, y0, y1 } = def.fit;
  const off = bodyOffsetY(b.height); // so fit boxes move with the mannequin
  return { x0: CX - halfW * b.width, x1: CX + halfW * b.width, y0: y0 * b.height + off, y1: y1 * b.height + off };
}

/** Position/scale values that make a garment fill its fit box. The box is the space offered;
 *  the garment (a spring) stretches to it, within its own min/max (see sizing.ts). */
export function fitToBox(def: GarmentDef, b: BodyShape): Pick<PlacedItem, "x" | "y" | "scale" | "sy"> {
  const t = targetBox(def, b);
  const { w: wExt, h: hExt } = garmentExtents(def);
  const w = allocate(wExt, t.x1 - t.x0), h = allocate(hExt, t.y1 - t.y0);
  const scale = w / def.width;
  return { x: (t.x0 + t.x1) / 2, y: (t.y0 + t.y1) / 2, scale, sy: h / (def.height * scale) };
}

/** The garment's current bounding box on the canvas (ignores rotation, which isn't used yet). */
export function itemBox(it: PlacedItem, def: GarmentDef): Box {
  const hw = (def.width * it.scale) / 2, hh = (def.height * it.scale * it.sy) / 2;
  return { x0: it.x - hw, x1: it.x + hw, y0: it.y - hh, y1: it.y + hh };
}

/** Largest distance between corresponding corners of two boxes. */
export function cornerDistance(a: Box, b: Box): number {
  const d = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
  return Math.max(d(a.x0, a.y0, b.x0, b.y0), d(a.x1, a.y0, b.x1, b.y0),
                  d(a.x0, a.y1, b.x0, b.y1), d(a.x1, a.y1, b.x1, b.y1));
}

/** Looser "alignment" snap: while moving, a garment whose center is within SNAP_POS_X of the body's
 *  center line and whose anchor edge is within SNAP_POS_Y of its target edge snaps into place
 *  at its current size. Once it is resized to the fit box it becomes fully attached. */
export const SNAP_POS_X = 80;
export const SNAP_POS_Y = 60;

/** Where an item of its current size sits when aligned: centered on the body, with its top edge on
 *  the fit box's top edge (for shoes, the bottom edge on the fit box's bottom edge). */
export function alignedPosition(it: PlacedItem, def: GarmentDef, b: BodyShape): { x: number; y: number } {
  const t = targetBox(def, b);
  const box = itemBox(it, def);
  const h = box.y1 - box.y0;
  return { x: (t.x0 + t.x1) / 2, y: def.slot === "shoes" ? t.y1 - h / 2 : t.y0 + h / 2 };
}

/** True if the item is currently sitting in its aligned position (even if its size is off). */
export function isAligned(it: PlacedItem, def: GarmentDef, b: BodyShape): boolean {
  const a = alignedPosition(it, def, b);
  return Math.hypot(it.x - a.x, it.y - a.y) < 1;
}

/** Snap an item after a move or resize:
 *  1. corners all close to the fit box -> snap fully to it and mark attached (follows body sliders);
 *  2. (moves only) roughly in position -> snap into the aligned position at its current size;
 *  3. otherwise leave it alone. Items in cases 2 and 3 are not attached.
 *  Alignment snapping is skipped while resizing so it can't fight the edge you're dragging. */
export function snapToBox(it: PlacedItem, def: GarmentDef, b: BodyShape, mode: "move" | "resize" = "move"): PlacedItem {
  if (cornerDistance(itemBox(it, def), targetBox(def, b)) < SNAP_CORNER) {
    return { ...it, ...fitToBox(def, b), attached: true };
  }
  if (mode === "move") {
    const a = alignedPosition(it, def, b);
    if (Math.abs(it.x - a.x) < SNAP_POS_X && Math.abs(it.y - a.y) < SNAP_POS_Y) {
      return { ...it, x: a.x, y: a.y, attached: false };
    }
  }
  return { ...it, attached: false };
}
