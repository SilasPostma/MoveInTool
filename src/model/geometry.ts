import { APARTMENT } from './apartment';
import { FURNITURE_BY_ID, OPEN_CURTAIN_WIDTH, dimsFor, optsFor } from './furniture';
import type { Dims, DoorSpec, FurnitureDef, ItemState, Opts, Rect } from './types';

export type Pt = [number, number];

export type Footprint = { cx: number; cy: number; w: number; d: number; rot: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Local (x across, y back→front) to plan coordinates. Rotation is clockwise in the plan (SVG convention). */
export function toPlan(fp: Footprint, lx: number, ly: number): Pt {
  const c = Math.cos(rad(fp.rot));
  const s = Math.sin(rad(fp.rot));
  return [fp.cx + lx * c - ly * s, fp.cy + lx * s + ly * c];
}

export function footprint(def: FurnitureDef, item: ItemState, dims: Dims): Footprint {
  let w = dims.w;
  let off = 0;
  if (def.curtain && item.open) {
    const ow = Math.min(OPEN_CURTAIN_WIDTH, dims.w);
    off = ((dims.w - ow) / 2) * (def.curtain === 'left' ? -1 : 1);
    w = ow;
  }
  const fp0: Footprint = { cx: item.x, cy: item.y, w: dims.w, d: dims.d, rot: item.rot };
  const [cx, cy] = toPlan(fp0, off, 0);
  return { cx, cy, w, d: dims.d, rot: item.rot };
}

export function corners(fp: Footprint): Pt[] {
  const hw = fp.w / 2;
  const hd = fp.d / 2;
  return [toPlan(fp, -hw, -hd), toPlan(fp, hw, -hd), toPlan(fp, hw, hd), toPlan(fp, -hw, hd)];
}

function ellipse(fp: Footprint, n = 16): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(toPlan(fp, (Math.cos(a) * fp.w) / 2, (Math.sin(a) * fp.d) / 2));
  }
  return out;
}

export function rectPoly(r: Rect): Pt[] {
  return [
    [r.x1, r.y1],
    [r.x2, r.y1],
    [r.x2, r.y2],
    [r.x1, r.y2],
  ];
}

export function polyBounds(poly: Pt[]): Rect {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

/** Separating axis test; true when the convex polygons overlap by more than eps. */
export function polysOverlap(a: Pt[], b: Pt[], eps = 0.6): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const nx = p2[1] - p1[1];
      const ny = p1[0] - p2[0];
      const len = Math.hypot(nx, ny) || 1;
      const ax = nx / len;
      const ay = ny / len;
      let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
      for (const p of a) {
        const v = p[0] * ax + p[1] * ay;
        aMin = Math.min(aMin, v);
        aMax = Math.max(aMax, v);
      }
      for (const p of b) {
        const v = p[0] * ax + p[1] * ay;
        bMin = Math.min(bMin, v);
        bMax = Math.max(bMax, v);
      }
      if (aMax - bMin <= eps || bMax - aMin <= eps) return false;
    }
  }
  return true;
}

const anyOverlap = (as: Pt[][], bs: Pt[][], eps = 0.6) => as.some((a) => bs.some((b) => polysOverlap(a, b, eps)));

export function pointInPoly(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const zOverlap = (a1: number, a2: number, b1: number, b2: number) => Math.min(a2, b2) - Math.max(a1, b1) > 0.5;

/** The square a door leaf sweeps through (a slightly generous approximation of the arc). */
export function doorSwingRect(d: DoorSpec): Rect {
  const w = d.a2 - d.a1;
  return d.dir < 0 ? { x1: d.a1, y1: d.at - w, x2: d.a2, y2: d.at } : { x1: d.a1, y1: d.at, x2: d.a2, y2: d.at + w };
}

/** The area in front of an item that its doors/drawers swing into. */
export function frontZone(fp: Footprint, depth: number): Pt[] {
  const hw = fp.w / 2;
  const hd = fp.d / 2;
  return [toPlan(fp, -hw, hd), toPlan(fp, hw, hd), toPlan(fp, hw, hd + depth), toPlan(fp, -hw, hd + depth)];
}

// ---------------------------------------------------------------------------

export type Placed = {
  uid: string;
  def: FurnitureDef;
  item: ItemState;
  dims: Dims;
  opts: Opts;
  fp: Footprint;
  /** main outline */
  poly: Pt[];
  /** all outlines (main + extras such as the sofa's footstool) */
  polys: Pt[][];
  /** extra rects in local coordinates, for drawing */
  extras: Rect[];
  z1: number;
  z2: number;
};

export function placeOne(uid: string, item: ItemState, dimsOverride: Record<string, Dims>): Placed | null {
  const def = FURNITURE_BY_ID[item.def];
  if (!def) return null;
  const dims = dimsFor(def, dimsOverride, item);
  const opts = optsFor(def, item);
  const fp = footprint(def, item, dims);
  const poly = def.round ? ellipse(fp) : corners(fp);
  const extras = def.extraFootprint?.(dims, opts) ?? [];
  const polys = [poly, ...extras.map((r) => [toPlan(fp, r.x1, r.y1), toPlan(fp, r.x2, r.y1), toPlan(fp, r.x2, r.y2), toPlan(fp, r.x1, r.y2)] as Pt[])];
  return { uid, def, item, dims, opts, fp, poly, polys, extras, z1: item.elev, z2: item.elev + dims.h };
}

export function placedItems(items: Record<string, ItemState>, dimsOverride: Record<string, Dims>): Placed[] {
  const out: Placed[] = [];
  for (const [uid, item] of Object.entries(items)) {
    if (!item.placed) continue;
    const p = placeOne(uid, item, dimsOverride);
    if (p) out.push(p);
  }
  return out;
}

export type Issue = { id: string; level: 'error' | 'warn'; text: string };

export function findIssues(placed: Placed[]): Issue[] {
  const issues: Issue[] = [];
  const A = APARTMENT;
  for (const p of placed) {
    if (p.def.rug) continue;
    const wallHit = A.walls.find((w) => anyOverlap(p.polys, [rectPoly(w)]));
    if (wallHit) issues.push({ id: p.uid, level: 'error', text: `${p.def.name} goes into a wall` });
    for (const f of A.fixed) {
      if (!f.solid) continue;
      if (zOverlap(p.z1, p.z2, f.z1, f.z2) && anyOverlap(p.polys, [rectPoly(f)])) {
        issues.push({ id: p.uid, level: 'error', text: `${p.def.name} overlaps ${f.label.replace(' ≈', '').replace(' ?', '')}` });
      }
    }
    if (p.z1 < 200) {
      for (const d of A.doors) {
        if (anyOverlap(p.polys, [rectPoly(doorSwingRect(d))], 2)) issues.push({ id: p.uid, level: 'warn', text: `${p.def.name} is in the swing of the ${d.label.toLowerCase()}` });
      }
    }
    if (p.def.frontClearance) {
      const zone = frontZone(p.fp, p.def.frontClearance);
      const blocked = placed.find((o) => o !== p && !o.def.rug && !o.def.curtain && o.z1 < p.z2 && o.z2 > p.z1 && anyOverlap([zone], o.polys, 2));
      const wallBlocked = A.walls.some((w) => polysOverlap(zone, rectPoly(w), 2)) || A.fixed.some((f) => f.solid && f.z1 < p.z2 && polysOverlap(zone, rectPoly(f), 2));
      if (blocked) issues.push({ id: p.uid, level: 'warn', text: `${p.def.name}: doors/drawers blocked by ${blocked.def.name}` });
      else if (wallBlocked) issues.push({ id: p.uid, level: 'warn', text: `${p.def.name}: doors/drawers can't open fully` });
    }
  }
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i];
      const b = placed[j];
      if (a.def.rug || b.def.rug) continue;
      if (a.def.curtain && b.def.curtain) continue;
      if (zOverlap(a.z1, a.z2, b.z1, b.z2) && anyOverlap(a.polys, b.polys)) {
        issues.push({ id: a.uid, level: 'error', text: `${a.def.name} overlaps ${b.def.name}` });
        issues.push({ id: b.uid, level: 'error', text: `${b.def.name} overlaps ${a.def.name}` });
      }
    }
  }
  return issues;
}

/** Height of the surface under a point (top of the highest piece there), for lamps/plants/books placed on furniture. */
export function surfaceUnder(pt: Pt, placed: Placed[], exclude: Set<string>, below = 200): number {
  let best = 0;
  for (const p of placed) {
    if (exclude.has(p.uid) || p.def.rug || p.def.curtain || p.def.onSurface) continue;
    if (p.z2 > below || p.z2 <= best) continue;
    if (p.polys.some((poly) => pointInPoly(pt, poly))) best = p.z2;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Clearances: distance from an item's bounding box to the nearest obstacle in each direction.

export type Obstacle = { r: Rect; label: string };

export function obstacleRects(placed: Placed[], excludeIds: Set<string>, z1: number, z2: number): Obstacle[] {
  const out: Obstacle[] = APARTMENT.walls.map((w) => ({ r: w as Rect, label: 'wall' }));
  for (const f of APARTMENT.fixed) if (f.solid && zOverlap(z1, z2, f.z1, f.z2)) out.push({ r: f, label: f.label });
  for (const p of placed) {
    if (excludeIds.has(p.uid) || p.def.rug) continue;
    if (!zOverlap(z1, z2, p.z1, p.z2)) continue;
    for (const poly of p.polys) out.push({ r: polyBounds(poly), label: p.def.name });
  }
  return out;
}

export type Gap = { dir: 'n' | 's' | 'e' | 'w'; dist: number; from: Pt; to: Pt };

export function gaps(box: Rect, obstacles: Obstacle[], maxDist = 400): Gap[] {
  const out: Gap[] = [];
  const midX = (box.x1 + box.x2) / 2;
  const midY = (box.y1 + box.y2) / 2;
  const spanX = (o: Rect) => Math.min(o.x2, box.x2) - Math.max(o.x1, box.x1) > 0.5;
  const spanY = (o: Rect) => Math.min(o.y2, box.y2) - Math.max(o.y1, box.y1) > 0.5;
  const best: Record<string, number> = { n: Infinity, s: Infinity, e: Infinity, w: Infinity };
  for (const { r } of obstacles) {
    if (spanX(r)) {
      if (r.y2 <= box.y1 + 0.5) best.n = Math.min(best.n, box.y1 - r.y2);
      if (r.y1 >= box.y2 - 0.5) best.s = Math.min(best.s, r.y1 - box.y2);
    }
    if (spanY(r)) {
      if (r.x2 <= box.x1 + 0.5) best.w = Math.min(best.w, box.x1 - r.x2);
      if (r.x1 >= box.x2 - 0.5) best.e = Math.min(best.e, r.x1 - box.x2);
    }
  }
  if (best.n <= maxDist) out.push({ dir: 'n', dist: best.n, from: [midX, box.y1], to: [midX, box.y1 - best.n] });
  if (best.s <= maxDist) out.push({ dir: 's', dist: best.s, from: [midX, box.y2], to: [midX, box.y2 + best.s] });
  if (best.w <= maxDist) out.push({ dir: 'w', dist: best.w, from: [box.x1, midY], to: [box.x1 - best.w, midY] });
  if (best.e <= maxDist) out.push({ dir: 'e', dist: best.e, from: [box.x2, midY], to: [box.x2 + best.e, midY] });
  return out;
}

/** Snap an axis-aligned bounding box so its edges touch nearby obstacle faces. Returns the correction to apply. */
export function snapOffset(box: Rect, obstacles: Obstacle[], threshold: number): [number, number] {
  let bestX = { d: threshold, v: 0 };
  let bestY = { d: threshold, v: 0 };
  const near = (a1: number, a2: number, b1: number, b2: number) => Math.min(a2, b2) - Math.max(a1, b1) > -threshold;
  for (const { r } of obstacles) {
    if (near(box.y1, box.y2, r.y1, r.y2)) {
      for (const [edge, face] of [
        [box.x1, r.x2],
        [box.x2, r.x1],
      ]) {
        const dd = Math.abs(face - edge);
        if (dd < bestX.d) bestX = { d: dd, v: face - edge };
      }
    }
    if (near(box.x1, box.x2, r.x1, r.x2)) {
      for (const [edge, face] of [
        [box.y1, r.y2],
        [box.y2, r.y1],
      ]) {
        const dd = Math.abs(face - edge);
        if (dd < bestY.d) bestY = { d: dd, v: face - edge };
      }
    }
  }
  return [bestX.v, bestY.v];
}
