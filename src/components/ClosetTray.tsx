/**
 * ClosetTray.tsx: the accordion tray of garments (left panel).
 *
 * Layer:    view
 * Role:     One section open at a time (tops, bottoms, dresses, sweaters, shoes). Pressing a garment calls
 *           onStartDrag; the drag itself is handled by App.
 * Uses:     catalog.ts, Garment.tsx
 * Used by:  App.tsx
 */

import { useState } from "react";
import type { Slot } from "../types";
import { CATALOG } from "../catalog";
import { Garment } from "./Garment";

// Section order and display labels (matches the mockup's tops / bottoms / dresses / sweaters / shoes).
const SECTIONS: { slot: Slot; label: string }[] = [
  { slot: "top", label: "tops" },
  { slot: "bottom", label: "bottoms" },
  { slot: "dress", label: "dresses" },
  { slot: "sweater", label: "sweaters" },
  { slot: "shoes", label: "shoes" },
];

export function ClosetTray({ onStartDrag }: { onStartDrag: (garmentId: string, e: React.PointerEvent) => void }) {
  const [open, setOpen] = useState<Slot | null>("top");
  return (
    <aside className="tray">
      {SECTIONS.map(({ slot, label }) => {
        const isOpen = open === slot;
        return (
          <section key={slot} className="tray-section">
            <button className="tray-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : slot)}>
              <span>{label}</span>
              {/* chevron flips when open */}
              <svg viewBox="0 0 24 24" width="22" height="22" className={isOpen ? "chev up" : "chev"}>
                <path d="M3 8 L12 17 L21 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
            {isOpen && (
              <div className="tray-grid">
                {CATALOG.filter((g) => g.slot === slot).map((g) => (
                  <div key={g.id} className="tray-item" onPointerDown={(e) => onStartDrag(g.id, e)} title={g.name}>
                    <svg viewBox={`-5 -5 ${g.width + 10} ${g.height + 10}`}>
                      <Garment def={g} color={g.defaultColor} uid={`tray-${g.id}`} />
                    </svg>
                    <span>{g.name}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </aside>
  );
}
