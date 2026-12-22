/**
 * Backdrop.tsx: the stage: curtain, rod and pedestal.
 *
 * Layer:    view
 * Role:     Purely decorative. The pedestal sits at the fixed FLOOR_Y; the mannequin is positioned so its
 *           feet always rest on it. Pointer events pass through, so clicking it deselects (via Canvas).
 * Uses:     anchors.ts
 * Used by:  components/Canvas.tsx
 */

import { CANVAS_H, CX, FLOOR_Y } from "../anchors";

const CURTAIN = "#869a92";
const ROD_Y = 34;

export function Backdrop() {
  const floorY = FLOOR_Y + 2; // pedestal top surface
  // Little rings along the rod, evenly spaced.
  const rings = Array.from({ length: 13 }, (_, i) => 52 + i * 24.5);
  return (
    <g pointerEvents="none">
      {/* curtain panel */}
      <rect x={52} y={ROD_Y} width={296} height={CANVAS_H - ROD_Y - 26} fill={CURTAIN} />
      {/* rod with end knobs and rings */}
      <rect x={26} y={ROD_Y - 8} width={348} height={14} rx={7} fill="#d9d9d9" stroke="#9a9a9a" />
      <circle cx={26} cy={ROD_Y - 1} r={9} fill="#d9d9d9" stroke="#9a9a9a" />
      <circle cx={374} cy={ROD_Y - 1} r={9} fill="#d9d9d9" stroke="#9a9a9a" />
      {rings.map((x) => (
        // vertical half circle ")" spanning the rod's thickness, like the rings in the reference
        <path key={x} d={`M${x} ${ROD_Y - 7} A6 6 0 0 1 ${x} ${ROD_Y + 5}`}
              fill="none" stroke="#6b6b6b" strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {/* pedestal: front face + elliptical top */}
      <rect x={CX - 120} y={floorY} width={240} height={CANVAS_H - floorY} fill="#7d7d7f" />
      <ellipse cx={CX} cy={floorY} rx={132} ry={14} fill="#8f8f91" />
    </g>
  );

  
}



