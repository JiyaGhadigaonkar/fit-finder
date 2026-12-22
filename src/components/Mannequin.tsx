/**
 * Mannequin.tsx: the mannequin, drawn from BodyShape.
 *
 * Layer:    view
 * Role:     Procedural SVG, so the height/width sliders reshape it live. Arms swing outward at ARM_ANGLE from a
 *           pivot fixed to the shoulder, drawn at the default size and scaled by (width, height) so they stay
 *           attached to the body and line up with the sleeves generated in catalog.ts.
 * Uses:     anchors.ts (landmarks and arm constants)
 * Used by:  components/Canvas.tsx
 */

import type { BodyShape } from "../types";
import { ARM_ANGLE, ARM_HALF, ARM_LEN, ARM_PIVOT_X, ARM_PIVOT_Y, CX, FEET_Y, HIP_Y, LEG_OVERLAP, SHOULDER_Y, bodyOffsetY } from "../anchors";

export function Mannequin({ body }: { body: BodyShape }) {
  const h = body.height, w = body.width;
  const legTop = (HIP_Y - LEG_OVERLAP) * h, legLen = (FEET_Y - HIP_Y + LEG_OVERLAP) * h;
  // One arm = rounded rect hanging down from (0,0), then rotated about the shoulder pivot.
  // Non-scaling stroke so the outline stays crisp when the arm group is scaled by width/height.
  const arm = <rect x={-ARM_HALF} y={-8} width={2 * ARM_HALF} height={ARM_LEN} rx={ARM_HALF} vectorEffect="non-scaling-stroke" />;
  return (
    <g fill={body.skinTone} stroke="rgba(0,0,0,.25)" strokeWidth={1.5}
       transform={`translate(0 ${bodyOffsetY(h)})`}>
      {/* Arms first so the torso overlaps their top edge. They are drawn at the default body size
          and scaled by (width, height) about the center line: exactly the transform the garments get,
          so sleeves stay lined up with the arms at any slider setting. */}
      <g transform={`translate(${CX} 0) scale(${w} ${h})`}>
        <g transform={`translate(${-ARM_PIVOT_X} ${ARM_PIVOT_Y}) rotate(${ARM_ANGLE})`}>{arm}</g>
        <g transform={`translate(${ARM_PIVOT_X} ${ARM_PIVOT_Y}) rotate(${-ARM_ANGLE})`}>{arm}</g>
      </g>
      <circle cx={CX} cy={70 * h} r={30} />                                       {/* head */}
      <rect x={CX - 10} y={95 * h} width={20} height={20} />                      {/* neck */}
      <path d={`M${CX - 55 * w} ${SHOULDER_Y * h} L${CX + 55 * w} ${SHOULDER_Y * h}
               L${CX + 45 * w} ${HIP_Y * h} L${CX - 45 * w} ${HIP_Y * h} Z`} />   {/* torso */}
      {/* Legs: both the position AND the thickness scale with width (36 * w), so they stay symmetric
          about the center line and keep matching the jeans, which scale the same way. */}
      <rect x={CX - 42 * w} y={legTop} width={36 * w} height={legLen} rx={12} />  {/* left leg */}
      <rect x={CX + 6 * w} y={legTop} width={36 * w} height={legLen} rx={12} />   {/* right leg */}
    </g>
  );
}
