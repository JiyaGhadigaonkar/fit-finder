# fit finder (SSUI P4)

Dress a mannequin on an SVG canvas: drag garments from a tray, snap them to body anchors,
recolor, reorder layers, reshape the mannequin, and undo/redo everything.

## Run
Requires Node >= 22.12.

```sh
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # typecheck + production build
```

## Features
- Drag garments from the closet tray onto the mannequin; layer order can be changed (bring forward / send back).
- Two-stage snapping: corners near the mannequin's fit box lock the garment on (attached); otherwise it aligns in place.
- Attached and in-place garments follow the mannequin's height and width sliders (body to garment only, never the reverse).
- 8-handle resizing (corners keep proportions, edges change width or height) within spring min/max limits.
- Recolor, patterns (stripes, dots, plaid; not on shoes), skin tone, mannequin height and width.
- Undo / redo (Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z); a whole drag is one step; selecting is not a step.

## Class concepts used
Undo/redo stacks (`history.ts`), springs and struts (`sizing.ts`), one-way constraints and snapping (`anchors.ts`),
focus dispatch / drag state machine (`pointerDrag.ts`), model-view-controller (`types.ts`, components, `App.tsx`).

## Toolkit / versions
React 19, TypeScript 7.0.2, Vite 8.3.0 (@vitejs/plugin-react). No drag-and-drop or canvas
library: dragging, snapping, layering, and hit-testing are hand-written (see `src/interactors`, `src/anchors.ts`).
No backend; everything runs client-side.

## Layout
Every source file starts with a header comment saying what it is for, its layer, what it uses and what uses it.

**Model**
- `src/types.ts`: data model (`Outfit` is the single source of truth)
- `src/history.ts`: undo/redo hook (snapshots, capped at 100 steps; `preview` + `endGesture` make a drag one step)

**Logic** (functions, no UI)
- `src/anchors.ts`: body landmarks, fit boxes and the two-stage snapping
- `src/sizing.ts`: springs-and-struts sizing (min / natural / max, `allocate`)
- `src/catalog.ts`: the closet (garment paths and fit regions; sleeved tops are generated from the arm geometry)

**View and input**
- `src/App.tsx`: state wiring, tray-to-canvas drop, keyboard shortcuts, click-away deselect
- `src/interactors/pointerDrag.ts`: the raw pointer-event drag + client-to-SVG coordinates
- `src/components/`: `Canvas` (select / move / 8-handle resize), `Mannequin`, `Backdrop`, `Garment`, `ClosetTray`, `StylePanel`
- `src/main.tsx`: entry point; `src/style.css`: all styling
