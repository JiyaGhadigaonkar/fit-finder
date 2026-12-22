/**
 * App.tsx: top-level component: owns the state and wires everything together.
 *
 * Layer:    view (the app's controller)
 * Role:     Holds the undoable Outfit (through useHistory) and which item is selected. Turns tray drops,
 *           canvas moves/resizes, panel edits, keyboard shortcuts and click-away into state changes.
 *           State flows down to the components as props; their events flow back up as callbacks.
 * Uses:     history.ts, catalog.ts, anchors.ts, interactors/pointerDrag.ts, components/*
 * Used by:  main.tsx
 * Class:    undo/redo stacks; one-way constraint (body changes re-fit attached garments); MVC wiring
 */

import { useEffect, useRef, useState } from "react";
import type { BodyShape, Outfit, PatternId, PlacedItem, Slot } from "./types";
import { useHistory } from "./history";
import { byId } from "./catalog";
import { SNAP_DROP, alignedPosition, fitToBox, isAligned, snapToBox } from "./anchors";
import { clientToSvg, startDrag } from "./interactors/pointerDrag";
import { ClosetTray } from "./components/ClosetTray";
import { Canvas } from "./components/Canvas";
import { StylePanel } from "./components/StylePanel";
import { Garment } from "./components/Garment";

const INITIAL: Outfit = {
  items: [],
  body: { skinTone: "#e8b894", height: 1, width: 1 },
};

/** Default stacking rank per slot so e.g. a jacket lands over a shirt, shoes over pants. */
const LAYER_RANK: Record<Slot, number> = { dress: 0, bottom: 1, top: 2, sweater: 3, shoes: 4 };

let nextUid = 1;

export default function App() {
  const { state: outfit, commit, preview, endGesture, undo, redo, canUndo, canRedo } = useHistory(INITIAL);
  const svgRef = useRef<SVGSVGElement>(null);
  // Ghost garment that follows the pointer while dragging out of the tray.
  const [ghost, setGhost] = useState<{ garmentId: string; x: number; y: number } | null>(null);

  // Selection is plain UI state, kept outside the undo history so selecting isn't an undo step.
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const selected = outfit.items.find((i) => i.uid === selectedUid);

  // ---- Drag from tray -> canvas ------------------------------------------------
  /**
   * Starts dragging a garment out of the closet tray (runs when a tray item is pressed).
   * A "ghost" copy of the garment follows the pointer: its position lives in `ghost` state and is
   * drawn at the bottom of this component's JSX. When the pointer is released over the canvas,
   * dropOnCanvas() places the garment there; a release anywhere else does nothing.
   */
  const onTrayDrag = (garmentId: string, e: React.PointerEvent) => {
    e.preventDefault();
    setGhost({ garmentId, x: e.clientX, y: e.clientY });
    startDrag({
      onMove: (x, y) => setGhost({ garmentId, x, y }),
      onEnd: (x, y) => {
        setGhost(null);
        const svg = svgRef.current!;
        const r = svg.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) return; // dropped outside
        dropOnCanvas(garmentId, clientToSvg(svg, x, y));
      },
    });
  };

  /**
   * Adds a new garment to the outfit at drop point `p` (canvas coordinates).
   *  - Dropped "near" its fit box (the drop is within SNAP_DROP of the box's center): the garment
   *    snaps exactly onto the box and is marked attached, so it follows the body sliders.
   *    Otherwise it is placed free, centered on the drop point.
   *  - Layering: it is inserted after the last item of equal or lower LAYER_RANK, so a sweater lands
   *    over a top and shoes over pants without any manual reordering.
   *  - It becomes the selected item. Selecting is not an undo step, but the add itself is (commit).
   * The uid is made OUTSIDE the commit() callback: React may run that callback twice in development
   * (StrictMode), which would skip ids and break the link to the selection.
   */
  const dropOnCanvas = (garmentId: string, p: { x: number; y: number }) => {
    const def = byId(garmentId);
    const uid = `i${nextUid++}`;
    setSelectedUid(uid); // select the new item (not an undo step)
    commit((o) => {
      const fit = fitToBox(def, o.body);
      const near = Math.hypot(p.x - fit.x, p.y - fit.y) < SNAP_DROP;
      const item: PlacedItem = {
        uid, garmentId, color: def.defaultColor, pattern: "solid", rotation: 0,
        ...(near ? fit : { ...fit, x: p.x, y: p.y }), attached: near,
      };
      // Insert after the last item whose rank is <= ours (sensible default layering).
      let idx = o.items.length;
      while (idx > 0 && LAYER_RANK[byId(o.items[idx - 1].garmentId).slot] > LAYER_RANK[def.slot]) idx--;
      const items = [...o.items.slice(0, idx), item, ...o.items.slice(idx)];
      return { ...o, items };
    });
  };

  // ---- Edits on the selected item ---------------------------------------------
  /** Returns an updater (Outfit -> Outfit) that overwrites some fields of ONE item, with no snapping.
   *  Used for color, pattern and "fit to mannequin" changes. */
  const patchItem = (uid: string, patch: Partial<PlacedItem>) => (o: Outfit): Outfit =>
    ({ ...o, items: o.items.map((i) => (i.uid === uid ? { ...i, ...patch } : i)) });

  /**
   * Returns an updater (Outfit -> Outfit) for a MOVE or RESIZE of one item. Pass it to preview()
   * while a drag is in progress, so nothing is added to the undo history until the drag ends.
   *
   * @param uid    which placed item changed
   * @param patch  its new fields from the drag: { x, y } for a move, { scale, sy, x, y } for a resize
   * @param mode   "move" allows the loose alignment snap as well as the tight fit; "resize" allows
   *               only the tight fit, so alignment can't fight the edge you are dragging
   *
   * The merged item goes through snapToBox() (anchors.ts), which decides its final state:
   *   - all four corners close to the fit box  -> snapped exactly onto it and marked attached
   *   - roughly in place (moves only)          -> aligned at its current size, still free
   *   - otherwise                              -> left where the pointer put it, detached
   * Every other item is returned unchanged.
   */
  const updateItem = (uid: string, patch: Partial<PlacedItem>, mode: "move" | "resize") => (o: Outfit): Outfit => ({
    ...o, items: o.items.map((i) => (i.uid === uid ? snapToBox({ ...i, ...patch }, byId(i.garmentId), o.body, mode) : i)),
  });

  /** The "fit to mannequin" button: snap the selected item exactly onto its fit box and re-attach it
   *  (one undo step, since it goes through commit). Does nothing when nothing is selected. */
  const fitSelected = () => {
    if (!selected) return;
    commit((o) => patchItem(selected.uid, { ...fitToBox(byId(selected.garmentId), o.body), attached: true })(o));
  };

  /**
   * The "bring forward" / "send back" buttons. The order of Outfit.items IS the layer order (the last
   * item is drawn on top), so moving a layer just swaps the selected item with its neighbor: one
   * place later for "forward", one earlier for "back". Does nothing at either end of the stack.
   */
  const moveLayer = (dir: "forward" | "back") => {
    if (!selected) return;
    commit((o) => {
      const i = o.items.findIndex((x) => x.uid === selected.uid);
      const j = dir === "forward" ? i + 1 : i - 1;
      if (j < 0 || j >= o.items.length) return o;
      const items = [...o.items];
      [items[i], items[j]] = [items[j], items[i]];
      return { ...o, items };
    });
  };

  /**
   * Called on every step of a mannequin slider or skin-tone click. Uses preview() so a whole slider
   * drag becomes ONE undo step (the panel calls endGesture when the pointer is released).
   * This is the one-way constraint: garments follow the body, never the reverse (editing a garment
   * never changes the mannequin). How much a garment follows depends on its state:
   *   - attached (fully fitted):        re-fitted to the new fit box, so it moves AND resizes
   *   - aligned ("in place", own size): keeps its spot AND its proportions on the body: it scales by
   *                                     the same ratio the body changed (width by the width ratio,
   *                                     height by the height ratio), anchored on the fit box's top line
   *                                     and center, so a custom-sized garment still tracks the body
   *   - free (placed anywhere else):    stays exactly where the user put it
   * `o.body` is the body BEFORE this change, so isAligned() asks "was it sitting on the old line?".
   */
  const setBody = (body: BodyShape) => preview((o) => ({
    ...o, body,
    items: o.items.map((it) => {
      const def = byId(it.garmentId);
      if (it.attached) return { ...it, ...fitToBox(def, body) };
      if (isAligned(it, def, o.body)) {
        const rw = body.width / o.body.width, rh = body.height / o.body.height; // how much the body changed
        const scale = it.scale * rw;       // width = def.width * scale          -> grows by rw
        const sy = (it.sy * rh) / rw;      // height = def.height * scale * sy   -> grows by rh
        const resized = { ...it, scale, sy };
        const { x, y } = alignedPosition(resized, def, body); // top edge on the new top line, centered
        return { ...resized, x, y };
      }
      return it;
    }),
  }));

  /** Removes the selected garment from the outfit (one undo step) and clears the selection. */
  const deleteSelected = () => {
    if (!selected) return;
    commit((o) => ({ ...o, items: o.items.filter((i) => i.uid !== selected.uid) }));
    setSelectedUid(null);
  };

  // ---- Keyboard shortcuts ------------------------------------------------------
  // Cmd/Ctrl+Z = undo, Shift+Cmd/Ctrl+Z or Cmd/Ctrl+Y = redo. Delete/Backspace removes the selected
  // garment, except while typing in an input (so Backspace in a form field doesn't delete a garment).
  // The effect has no dependency list on purpose: it re-registers after every render, so the handler
  // always sees the current undo/redo/delete functions.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && !(e.target instanceof HTMLInputElement)) deleteSelected();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); 

  // ---- Click-away deselect ---------------------------------------------------
  // The canvas <svg> is only a narrow strip, so clicks on the empty background beside it
  // (or the header gaps) never reached it. Listen on the window instead and deselect for
  // any press outside the canvas, panels, tray and toolbar. Escape also deselects.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (selectedUid === null) return;
      if ((e.target as Element).closest(".canvas, .panel, .tray, .toolbar, header, .ghost")) return;
      setSelectedUid(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedUid(null);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onEsc);
    return () => { window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onEsc); };
  });

  return (
    <div className="app">
      <header>
        {/* decorative dot border: a lone dot before the title, then a repeating small/large dot row */}
        <span className="dot" aria-hidden="true" />
        <h1>fit finder</h1>
        <div className="dots" aria-hidden="true" />
      </header>
      <main>
        <ClosetTray onStartDrag={onTrayDrag} />
        <div className="stage">
          {/* Layer buttons sit above the curtain and only show while an item is selected.
              The bar always keeps its height so the canvas doesn't jump when it appears. */}
          <div className="toolbar top">
            {selected && (
              <>
                <button onClick={() => moveLayer("forward")}>bring forward</button>
                <button onClick={() => moveLayer("back")}>send back</button>
              </>
            )}
          </div>
          <Canvas ref={svgRef} outfit={outfit} selectedUid={selectedUid}
            onSelect={setSelectedUid}
            onMove={(uid, x, y) => preview(updateItem(uid, { x, y }, "move"))}
            onResize={(uid, patch) => preview(updateItem(uid, patch, "resize"))}
            onMoveEnd={endGesture} />
          {/* Undo / redo / delete sit under the canvas */}
          <div className="toolbar">
            <button onClick={undo} disabled={!canUndo}>undo</button>
            <button onClick={redo} disabled={!canRedo}>redo</button>
            <button onClick={deleteSelected} disabled={!selected}>delete</button>
          </div>
        </div>
        <StylePanel selected={selected} body={outfit.body}
          onColor={(color) => selected && commit(patchItem(selected.uid, { color }))}
          onSize={(scale) => selected && preview(updateItem(selected.uid, { scale }, "resize"))}
          onPattern={(pattern: PatternId) => selected && commit(patchItem(selected.uid, { pattern }))}
          onFit={fitSelected}
          onBody={setBody} onGestureEnd={endGesture} />
      </main>
      {ghost && (
        <svg className="ghost" style={{ left: ghost.x, top: ghost.y }}
             width={byId(ghost.garmentId).width} height={byId(ghost.garmentId).height}
             viewBox={`0 0 ${byId(ghost.garmentId).width} ${byId(ghost.garmentId).height}`}>
          <Garment def={byId(ghost.garmentId)} color={byId(ghost.garmentId).defaultColor} uid="ghost" />
        </svg>
      )}
    </div>
  );
}

