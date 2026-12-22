/**
 * StylePanel.tsx: the right-hand panel (selected item + mannequin).
 *
 * Layer:    view
 * Role:     Recolor, pattern and size the selected garment (patterns are hidden for shoes), shows whether it is
 *           fitted / in place / free, and holds the mannequin's skin tone, height and width controls.
 *           Layer-order buttons live above the canvas instead, see App.tsx.
 * Uses:     catalog.ts, anchors.ts, sizing.ts
 * Used by:  App.tsx
 */

import type { BodyShape, PatternId, PlacedItem } from "../types";
import { byId } from "../catalog";
import { isAligned } from "../anchors";
import { MAX_SCALE, MIN_SCALE } from "../sizing";

interface Props {
  selected: PlacedItem | undefined;
  body: BodyShape;
  onColor: (c: string) => void;
  onPattern: (p: PatternId) => void;
  onSize: (scale: number) => void;
  onFit: () => void;
  onBody: (b: BodyShape) => void;
  onGestureEnd: () => void; // called when a slider/swatch gesture finishes (records one undo step)
}

const SKIN_TONES = ["#f6d7c3", "#e8b894", "#c68a62", "#8d5a3b", "#5a3825"];
const PATTERNS: PatternId[] = ["solid", "stripes", "dots", "plaid"];

export function StylePanel({ selected, body, onColor, onPattern, onSize, onFit, onBody, onGestureEnd }: Props) {
  // Shoes stay solid-colored: no pattern picker for them.
  const canPattern = selected ? byId(selected.garmentId).slot !== "shoes" : false;
  return (
    <aside className="panel" onPointerUp={onGestureEnd} onKeyUp={onGestureEnd}>
      <h2>selected item</h2>
      {selected ? (
        <>
          <label>color <input type="color" value={selected.color} onChange={(e) => onColor(e.target.value)} /></label>
          {canPattern && (
            <div className="field">pattern
              <div className="row">
                {PATTERNS.map((p) => (
                  <button key={p} className={p === selected.pattern ? "on" : ""} onClick={() => onPattern(p)}>{p}</button>
                ))}
              </div>
            </div>
          )}
          <label>size <input type="range" min={MIN_SCALE} max={MAX_SCALE} step={0.01} value={selected.scale}
                 onChange={(e) => onSize(+e.target.value)} /></label>
          {/* attached = fully fitted (follows the sliders); aligned = in place but wrong size; else free */}
          <p className="hint">{selected.attached
            ? "● fitted to mannequin — follows its height and width"
            : isAligned(selected, byId(selected.garmentId), body)
              ? "◐ in place — scales with the body; resize to the dotted box to lock the fit"
              : "○ free — move it near the mannequin to snap"}</p>
          {!selected.attached && <button onClick={onFit}>fit to mannequin</button>}
        </>
      ) : <p className="hint">click a piece on the canvas, or drag its corners to resize.</p>}

      <h2>mannequin</h2>
      <div className="swatches">
        {SKIN_TONES.map((c) => (
          <button key={c} className="swatch" style={{ background: c }} onClick={() => onBody({ ...body, skinTone: c })} />
        ))}
      </div>
      <label>height <input type="range" min={0.85} max={1.15} step={0.01} value={body.height}
             onChange={(e) => onBody({ ...body, height: +e.target.value })} /></label>
      <label>width <input type="range" min={0.8} max={1.25} step={0.01} value={body.width}
             onChange={(e) => onBody({ ...body, width: +e.target.value })} /></label>
    </aside>
  );
}
