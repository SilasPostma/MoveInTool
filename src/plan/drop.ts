import { FURNITURE_BY_ID } from '../model/furniture';
import { findIssues, obstacleRects, placeOne, placedItems, polyBounds, snapOffset, surfaceUnder, type Placed, type Pt } from '../model/geometry';
import type { ItemState } from '../model/types';
import { useStore } from '../store';

// Dragging a piece from the side panel onto the plan (or the 3D floor): a catalog piece (a new copy)
// or one of your own pieces that isn't in this layout yet (placed where it's dropped).

export const DRAG_MIME = 'application/x-moveintool-piece';
export type PieceDrag = { defId: string; uid?: string };

// dragover events can't read the payload, so the piece being dragged is kept here
let current: PieceDrag | null = null;
export const draggedPiece = () => current;
export const endPieceDrag = () => {
  current = null;
};

export function startPieceDrag(e: React.DragEvent, p: PieceDrag) {
  current = p;
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(p));
  e.dataTransfer.effectAllowed = 'copyMove';
  // a small name chip follows the cursor; the plan draws the real footprint where it would land
  const chip = document.createElement('div');
  chip.className = 'drag-chip';
  chip.textContent = FURNITURE_BY_ID[p.defId]?.name ?? '';
  document.body.appendChild(chip);
  e.dataTransfer.setDragImage(chip, 14, 14);
  setTimeout(() => chip.remove());
  e.currentTarget.addEventListener('dragend', endPieceDrag, { once: true });
}

export type DropSpot = { piece: PieceDrag; x: number; y: number; elev: number; placed: Placed; level: 'ok' | 'warn' | 'error' };

const half = (v: number) => Math.round(v * 2) / 2;

/** Where the dragged piece would land with the cursor at `pt` (snapped to walls and furniture unless `free`). */
export function dropSpot(pt: Pt, free: boolean, piece = current): DropSpot | null {
  const def = piece && FURNITURE_BY_ID[piece.defId];
  if (!piece || !def) return null;
  const s = useStore.getState();
  const items = s.items();
  const prev = piece.uid ? items[piece.uid] : undefined;
  const others = placedItems(items, s.dims).filter((p) => p.uid !== piece.uid);
  const base: ItemState = { ...(prev ?? { def: def.id, rot: 0, elev: def.defaultElev ?? 0 }), x: half(pt[0]), y: half(pt[1]), placed: true } as ItemState;
  let me = placeOne('__drop', base, s.dims);
  if (!me) return null;
  let { x, y } = base;
  if (!free && !def.onSurface) {
    const [sx, sy] = snapOffset(polyBounds(me.polys.flat()), obstacleRects(others, new Set(), me.z1, me.z2), 10);
    x = half(x + sx);
    y = half(y + sy);
  }
  const elev = def.onSurface ? surfaceUnder([x, y], others, new Set()) : base.elev;
  me = placeOne('__drop', { ...base, x, y, elev }, s.dims)!;
  const iss = findIssues([...others, me]).filter((i) => i.id === '__drop');
  const level = iss.some((i) => i.level === 'error') ? 'error' : iss.length ? 'warn' : 'ok';
  return { piece, x, y, elev, placed: me, level };
}

/** Put the piece where dropSpot said. */
export function commitDrop(spot: DropSpot) {
  const s = useStore.getState();
  const { uid, defId } = spot.piece;
  if (uid && s.items()[uid]) {
    s.patchItems({ [uid]: { x: spot.x, y: spot.y, elev: spot.elev, placed: true } }, true);
    s.select([uid]);
  } else {
    s.addItem(defId, spot.x, spot.y, { elev: spot.elev });
  }
  endPieceDrag();
}
