/**
 * types.ts: the definitions of the data model (types only, no logic).
 *
 * Layer:    model, definitions only. The live Outfit value and its undo history are held by
 *           App.tsx (via history.ts), and App.tsx also acts as the controller that changes it.
 * Role:     Describes the SHAPE of the data; no values or behavior live here.
 *           Defines Outfit, PlacedItem (one garment on the canvas),
 *           GarmentDef (a garment in the closet), BodyShape and the fit-box shape.
 *           Which item is selected is UI state kept in App, deliberately NOT part of Outfit,
 *           so selecting never creates an undo step.
 * Uses:     nothing
 * Used by:  every other file
 * Class:    MVC (the model's shape; App.tsx holds the live model and is the controller)
 */

/** Body slots a garment can occupy. */
export type Slot = "top" | "bottom" | "dress" | "sweater" | "shoes";

export type PatternId = "solid" | "stripes" | "dots" | "plaid";

/** Region of the mannequin a garment is meant to cover, in body units.
 *  x is a half-width around the body's center line; y0/y1 are the top/bottom edges.
 *  The box is multiplied by the body's width/height sliders, so it follows the mannequin. */
export interface FitBox { halfW: number; y0: number; y1: number }

/** Static description of a garment in the closet tray (never changes at runtime). */
export interface GarmentDef {
  id: string;
  name: string;
  slot: Slot;
  /** Natural size in SVG units (the path is drawn inside a 0..width x 0..height box). */
  width: number;
  height: number;
  path: string;
  defaultColor: string;
  /** The mannequin region this garment snaps to. */
  fit: FitBox;
}

/** One garment placed on the canvas. Array order in Outfit.items = layer order (last = on top). */
export interface PlacedItem {
  uid: string;          // unique per placement (the same garment can be placed twice)
  garmentId: string;    // key into the catalog
  color: string;
  pattern: PatternId;
  x: number;            // center position in canvas coordinates
  y: number;
  scale: number;        // uniform scale (also sets the width)
  sy: number;           // extra vertical stretch relative to `scale` (lets a garment match body height)
  rotation: number;     // degrees
  /** True when the garment's corners are snapped to its mannequin fit box:
   *  body changes then re-fit the garment (but never the other way around). */
  attached: boolean;
}

export interface BodyShape {
  skinTone: string;
  height: number;       // 0.85 .. 1.15 multiplier
  width: number;        // 0.8 .. 1.25 multiplier
}

export interface Outfit {
  items: PlacedItem[];
  body: BodyShape;
}
