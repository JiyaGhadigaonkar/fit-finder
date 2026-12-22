/**
 * Garment.tsx: draws one garment as SVG.
 *
 * Layer:    view
 * Role:     Used in the tray, on the canvas and for the drag preview. Fills the garment path with its color,
 *           overlays the pattern (stripes / dots / plaid) and draws the outline last so it stays crisp.
 * Uses:     types.ts
 * Used by:  components/ClosetTray.tsx, Canvas.tsx, App.tsx (drag preview)
 */

import type { GarmentDef, PatternId } from "../types";

interface Props { def: GarmentDef; color: string; pattern?: PatternId; uid: string }

/** Pick a pattern ink color (near-white or near-black) that contrasts with the base color. */
function inkFor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.55 ? "#1a1a1a" : "#ffffff";
}

export function Garment({ def, color, pattern = "solid", uid }: Props) {
  const patId = `pat-${uid}`; // unique per placed item so patterns don't collide
  const ink = inkFor(color);
  return (
    <g>
      <path d={def.path} fill={color} />
      {pattern !== "solid" && (
        <>
          <defs>
            {/* 12x12 tile repeated across the garment; drawn in garment coordinates */}
            <pattern id={patId} patternUnits="userSpaceOnUse" width={12} height={12}>
              {pattern === "stripes" && <rect width={5} height={12} fill={ink} opacity={0.3} />}
              {pattern === "dots" && <circle cx={6} cy={6} r={2.2} fill={ink} opacity={0.35} />}
              {pattern === "plaid" && (
                <>
                  <rect width={5} height={12} fill={ink} opacity={0.22} />
                  <rect width={12} height={5} fill={ink} opacity={0.22} />
                </>
              )}
            </pattern>
          </defs>
          <path d={def.path} fill={`url(#${patId})`} />
        </>
      )}
      {/* outline last so it stays crisp over the pattern */}
      <path d={def.path} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </g>
  );
}
