/**
 * sizing.ts: springs-and-struts style size negotiation.
 *
 * Layer:    logic (pure functions, no UI)
 * Role:     Each garment axis reports (min, natural, max). The mannequin offers some space (the fit box);
 *           allocate() stretches or shrinks the garment toward it, clamped to [min, max].
 *           A garment is a 'spring'; a 'strut' would simply have min = natural = max.
 * Uses:     types.ts
 * Used by:  anchors.ts (fitToBox), components/Canvas.tsx (resize handles), components/StylePanel.tsx
 * Class:    springs & struts / min-natural-max layout
 */

import type { GarmentDef } from "./types";

export interface Extent { min: number; natural: number; max: number }

/** How far a garment may be shrunk/stretched, as multiples of its natural size. */
export const MIN_SCALE = 0.3, MAX_SCALE = 3;   // width (and uniform scale)
const MIN_HEIGHT = 0.25, MAX_HEIGHT = 6;        // height (may stretch more: tall jeans, long dresses)

/** A spring-like extent: natural size, with min/max given as multiples of it. */
export const spring = (natural: number, minFactor: number, maxFactor: number): Extent =>
  ({ min: natural * minFactor, natural, max: natural * maxFactor });

/** Phase 1: what size range does this garment say it can live in? */
export const garmentExtents = (def: GarmentDef): { w: Extent; h: Extent } => ({
  w: spring(def.width, MIN_SCALE, MAX_SCALE),
  h: spring(def.height, MIN_HEIGHT, MAX_HEIGHT),
});

/** Phase 2: give it `available` space; it stretches/shrinks to fit within [min, max]. */
export const allocate = (e: Extent, available: number): number =>
  Math.min(e.max, Math.max(e.min, available));
