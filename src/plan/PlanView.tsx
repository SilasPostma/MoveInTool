import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { APARTMENT, rectArea } from '../model/apartment';
import { FURNITURE_BY_ID, colorFor } from '../model/furniture';
import {
  doorSwingRect,
  frontZone,
  gaps,
  obstacleRects,
  placeOne,
  placedItems,
  polyBounds,
  surfaceUnder,
  snapOffset,
  type Issue,
  type Pt,
} from '../model/geometry';
import { doorSeams } from '../model/owned';
import type { ItemState } from '../model/types';
import { defaultDoorOpen, useItems, useStore } from '../store';
import { DRAG_MIME, commitDrop, draggedPiece, dropSpot, type DropSpot } from './drop';

type ViewTf = { scale: number; ox: number; oy: number };

type Drag =
  | { kind: 'move'; start: Pt; orig: Record<string, { x: number; y: number }>; moved: boolean }
  | { kind: 'rotate'; id: string; moved: boolean }
  | { kind: 'pan'; startScreen: Pt; orig: ViewTf; moved: boolean };

const ptsAttr = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');

/** Where new pieces go when added from the catalog with a click: the centre of what the plan shows. */
export const planViewport = { center: [180, 300] as Pt };
export { DRAG_MIME, startPieceDrag } from './drop';

export function PlanView({ issues }: { issues: Issue[] }) {
  const items = useItems();
  const dimsOverride = useStore((s) => s.dims);
  const selection = useStore((s) => s.selection);
  const doors = useStore((s) => s.doors);
  const { select, toggleSelect, patchItems, checkpoint } = useStore.getState();

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [tf, setTf] = useState<ViewTf | null>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const [ghost, setGhost] = useState<DropSpot | null>(null);

  // Fit the apartment into view on first layout and when the panel size changes a lot.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = () => {
    const b = APARTMENT.bounds;
    const pad = 40;
    const scale = Math.min((size.w - pad * 2) / (b.x2 - b.x1), (size.h - pad * 2) / (b.y2 - b.y1));
    setTf({ scale, ox: (size.w - (b.x2 - b.x1) * scale) / 2 - b.x1 * scale, oy: (size.h - (b.y2 - b.y1) * scale) / 2 - b.y1 * scale });
  };
  useEffect(fit, [size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const placed = useMemo(() => placedItems(items, dimsOverride), [items, dimsOverride]);
  const issueIds = useMemo(() => {
    const m = new Map<string, 'error' | 'warn'>();
    for (const i of issues) if (m.get(i.id) !== 'error') m.set(i.id, i.level);
    return m;
  }, [issues]);

  if (!tf) return <div className="plan" ref={wrapRef} />;
  const k = 1 / tf.scale; // cm per screen pixel
  {
    const b = APARTMENT.bounds;
    const cx = (size.w / 2 - tf.ox) / tf.scale;
    const cy = (size.h / 2 - tf.oy) / tf.scale;
    planViewport.center = [Math.min(Math.max(cx, b.x1 + 40), b.x2 - 40), Math.min(Math.max(cy, b.y1 + 40), b.y2 - 40)];
  }

  const toPlanPt = (e: { clientX: number; clientY: number }): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    return [(e.clientX - r.left - tf.ox) / tf.scale, (e.clientY - r.top - tf.oy) / tf.scale];
  };

  // ── pointer handling ──────────────────────────────────────────
  const onItemDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    let sel = selection;
    if (e.shiftKey) {
      toggleSelect(id);
      return;
    }
    if (!sel.includes(id)) {
      sel = [id];
      select(sel);
    }
    const orig: Record<string, { x: number; y: number }> = {};
    for (const s of sel) orig[s] = { x: items[s].x, y: items[s].y };
    drag.current = { kind: 'move', start: toPlanPt(e), orig, moved: false };
    svgRef.current!.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onRotateDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    drag.current = { kind: 'rotate', id, moved: false };
    svgRef.current!.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onBgDown = (e: React.PointerEvent) => {
    drag.current = { kind: 'pan', startScreen: [e.clientX, e.clientY], orig: tf, moved: false };
    svgRef.current!.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pan') {
      const dx = e.clientX - d.startScreen[0];
      const dy = e.clientY - d.startScreen[1];
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      setTf({ ...d.orig, ox: d.orig.ox + dx, oy: d.orig.oy + dy });
      return;
    }
    if (d.kind === 'rotate') {
      const it = items[d.id];
      const p = toPlanPt(e);
      let deg = (Math.atan2(p[1] - it.y, p[0] - it.x) * 180) / Math.PI - 90;
      if (!e.altKey) deg = Math.round(deg / 15) * 15;
      deg = ((deg + 540) % 360) - 180;
      if (!d.moved) checkpoint();
      d.moved = true;
      patchItems({ [d.id]: { rot: deg } });
      return;
    }
    // move
    const p = toPlanPt(e);
    let dx = p[0] - d.start[0];
    let dy = p[1] - d.start[1];
    if (!d.moved && Math.hypot(dx, dy) < 3 * k) return;
    if (!d.moved) checkpoint();
    d.moved = true;
    const ids = Object.keys(d.orig);
    if (!e.altKey) {
      // snap the group's bounding box to walls / fixed elements / other furniture
      const moved = ids.map((id) => placeOne(id, { ...items[id], x: d.orig[id].x + dx, y: d.orig[id].y + dy }, dimsOverride)!).filter((m) => !m.def.onSurface);
      if (moved.length === 0) {
        dx = round(dx);
        dy = round(dy);
      }
      const box = polyBounds(moved.flatMap((m) => m.polys.flat()));
      const z1 = Math.min(...moved.map((m) => m.z1));
      const z2 = Math.max(...moved.map((m) => m.z2));
      const obs = moved.length ? obstacleRects(placed, new Set(ids), z1, z2) : [];
      const [sx, sy] = snapOffset(box, obs, 10 * k);
      dx += sx;
      dy += sy;
    }
    const patches: Record<string, Partial<ItemState>> = {};
    const idSet = new Set(ids);
    for (const id of ids) {
      const x = round(d.orig[id].x + dx);
      const y = round(d.orig[id].y + dy);
      patches[id] = { x, y };
      // lamps, plants and books land on top of whatever is under them
      if (FURNITURE_BY_ID[items[id].def]?.onSurface) patches[id].elev = surfaceUnder([x, y], placed, idSet);
    }
    patchItems(patches);
  };

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (d?.kind === 'pan' && !d.moved) select([]);
  };

  const onWheel = (e: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const f = Math.exp(-e.deltaY * 0.0015);
    const scale = Math.min(Math.max(tf.scale * f, 0.2), 12);
    const real = scale / tf.scale;
    setTf({ scale, ox: mx - (mx - tf.ox) * real, oy: my - (my - tf.oy) * real });
  };

  // ── drawing ──────────────────────────────────────────────────
  const A = APARTMENT;
  const fs = 11 * k; // label font size in cm
  const sorted = [...placed].sort((a, b) => (a.def.rug ? -1 : 0) - (b.def.rug ? -1 : 0) || a.z1 - b.z1 || (a.def.curtain ? 1 : 0) - (b.def.curtain ? 1 : 0));

  const single = selection.length === 1 ? placed.find((p) => p.uid === selection[0]) : undefined;
  const selPlaced = placed.filter((p) => selection.includes(p.uid));
  let gapLines: ReturnType<typeof gaps> = [];
  if (selPlaced.length > 0) {
    const box = polyBounds(selPlaced.flatMap((p) => p.polys.flat()));
    const z1 = Math.min(...selPlaced.map((p) => p.z1));
    const z2 = Math.max(...selPlaced.map((p) => p.z2));
    gapLines = gaps(box, obstacleRects(placed, new Set(selection), z1, z2)).filter((g) => g.dist > 0.4);
  }

  const grid: React.ReactNode[] = [];
  for (let x = 0; x <= 700; x += 50) grid.push(<line key={`gx${x}`} x1={x} y1={-30} x2={x} y2={725} className={x % 100 === 0 ? 'grid major' : 'grid'} />);
  for (let y = 0; y <= 725; y += 50) grid.push(<line key={`gy${y}`} x1={-30} y1={y} x2={715} y2={y} className={y % 100 === 0 ? 'grid major' : 'grid'} />);

  return (
    <div
      className={`plan ${dragging ? 'dragging' : ''}`}
      ref={wrapRef}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        const spot = dropSpot(toPlanPt(e), e.altKey);
        setGhost((g) => (g && spot && g.x === spot.x && g.y === spot.y && g.level === spot.level && g.piece === spot.piece ? g : spot));
      }}
      onDragLeave={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node)) setGhost(null);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
        e.preventDefault();
        let piece = draggedPiece();
        try {
          piece ??= JSON.parse(e.dataTransfer.getData(DRAG_MIME));
        } catch {
          /* not ours */
        }
        const spot = dropSpot(toPlanPt(e), e.altKey, piece);
        setGhost(null);
        if (spot) commitDrop(spot);
      }}
    >
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        onPointerDown={onBgDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onWheel={onWheel}
        onDoubleClick={(e) => {
          const [x, y] = toPlanPt(e);
          if (x > 0 && x < 685 && y > 0 && y < 710) useStore.getState().walkFrom(x, y);
        }}
      >
        <defs>
          <pattern id="tile" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#d9dadc" />
            <path d="M20 0H0V20" fill="none" stroke="#c2c4c8" strokeWidth="0.8" />
          </pattern>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#ece9e2" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#bfb9ad" strokeWidth="1.5" />
          </pattern>
          <pattern id="rug" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="30" height="30" fill="#f1ebdf" />
            <path d="M0 0H30M0 0V30" stroke="#6b6a70" strokeWidth="1.6" opacity="0.55" />
          </pattern>
        </defs>
        <g transform={`translate(${tf.ox},${tf.oy}) scale(${tf.scale})`}>
          {/* floors */}
          {A.rooms.map((r) =>
            r.rects.map((rc, i) => (
              <rect key={`${r.id}${i}`} x={rc.x1} y={rc.y1} width={rc.x2 - rc.x1} height={rc.y2 - rc.y1} fill={r.floor === 'tile' ? 'url(#tile)' : '#ead8bf'} />
            )),
          )}
          {grid}

          {/* room labels */}
          {A.rooms.map((r) => (
            <text key={`lbl${r.id}`} x={r.labelAt[0]} y={r.labelAt[1]} className="room-label" fontSize={fs * 1.1} textAnchor="middle">
              {r.name}
              <tspan x={r.labelAt[0]} dy={fs * 1.3} className="room-area">
                {r.rects.reduce((a, rc) => a + rectArea(rc), 0).toFixed(1)} m²
              </tspan>
            </text>
          ))}

          {/* door swings: click a door to open or close it (also in 3D) */}
          {A.doors.map((d) => {
            const w = d.a2 - d.a1;
            const hx = d.hinge === 'a1' ? d.a1 : d.a2;
            const fx = d.hinge === 'a1' ? d.a2 : d.a1;
            const ey = d.at + d.dir * w;
            const sweep = (d.hinge === 'a1') !== d.dir > 0 ? 0 : 1;
            const sr = doorSwingRect(d);
            const open = doors[d.id] ?? defaultDoorOpen(d.id);
            return (
              <g
                key={d.id}
                className={`door ${open ? 'open' : 'closed'}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  useStore.getState().toggleDoor(d.id);
                }}
              >
                <title>{`${d.label}: click to ${open ? 'close' : 'open'}`}</title>
                <rect x={sr.x1} y={sr.y1} width={sr.x2 - sr.x1} height={sr.y2 - sr.y1} className="door-zone" />
                <path d={`M${fx} ${d.at} A${w} ${w} 0 0 ${sweep} ${hx} ${ey}`} className="door-arc" strokeWidth={k} />
                {open ? (
                  <>
                    <line x1={hx} y1={d.at} x2={hx} y2={ey} className="door-hit" strokeWidth={14 * k} />
                    <line x1={hx} y1={d.at} x2={hx} y2={ey} className="door-leaf" strokeWidth={2.5 * k} />
                  </>
                ) : (
                  <>
                    <line x1={hx} y1={d.at - d.dir * 2} x2={fx} y2={d.at - d.dir * 2} className="door-hit" strokeWidth={14 * k} />
                    <line x1={hx} y1={d.at - d.dir * 2} x2={fx} y2={d.at - d.dir * 2} className="door-leaf" strokeWidth={4 * k} />
                  </>
                )}
              </g>
            );
          })}

          {/* fixed elements */}
          {A.fixed.map((f) => (
            <g key={f.id}>
              <rect
                x={f.x1}
                y={f.y1}
                width={f.x2 - f.x1}
                height={f.y2 - f.y1}
                className={`fixed fixed-${f.kind}`}
                fill={f.kind === 'shaft' || f.kind === 'storage' ? 'url(#hatch)' : f.kind === 'glass' ? '#dcecef' : f.kind === 'radiator' ? '#ffffff' : f.kind === 'coats' ? '#efe9df' : f.kind === 'vent' ? '#ffffff' : '#f7f7f5'}
                strokeWidth={k}
              />
              {(f.x2 - f.x1) * tf.scale > 40 && (f.y2 - f.y1) * tf.scale > 14 && (
                <text x={(f.x1 + f.x2) / 2} y={(f.y1 + f.y2) / 2} fontSize={fs * 0.85} className="fixed-label" textAnchor="middle" dominantBaseline="middle" transform={f.y2 - f.y1 > (f.x2 - f.x1) * 2 ? `rotate(-90 ${(f.x1 + f.x2) / 2} ${(f.y1 + f.y2) / 2})` : undefined}>
                  {f.label}
                </text>
              )}
              {f.kind === 'coats' && (
                <>
                  <line x1={(f.x1 + f.x2) / 2} y1={f.y1} x2={(f.x1 + f.x2) / 2} y2={f.y2} className="seam" strokeWidth={1.5 * k} />
                  {Array.from({ length: Math.floor((f.y2 - f.y1) / 9) }, (_, i) => (
                    <line key={i} x1={f.x1 + 6} y1={f.y1 + 5 + i * 9} x2={f.x2 - 6} y2={f.y1 + 5 + i * 9} className="seam" strokeWidth={k} />
                  ))}
                </>
              )}
              {f.id === 'k-counter' && (
                <>
                  <rect x={8} y={495} width={44} height={40} rx={4} className="sink" strokeWidth={k} />
                  <rect x={6} y={602} width={50} height={56} rx={3} className="hob" strokeWidth={k} />
                </>
              )}
            </g>
          ))}

          {/* furniture */}
          {sorted.map((p) => {
            const sel = selection.includes(p.uid);
            const issue = issueIds.get(p.uid);
            const fp = p.fp;
            const fill = colorFor(p.def, p.opts);
            const cls = ['furn', sel ? 'selected' : '', issue ? `issue-${issue}` : '', p.def.rug ? 'rug' : '', p.def.curtain ? 'curtain' : '', p.def.wallMounted && !p.def.curtain ? 'wallmounted' : ''].join(' ');
            return (
              <g key={p.uid} className={cls} onPointerDown={(e) => onItemDown(e, p.uid)}>
                {p.def.frontClearance && (
                  <polygon points={ptsAttr(frontZone(fp, p.def.frontClearance))} className="front-zone" strokeWidth={k} />
                )}
                <g transform={`translate(${fp.cx},${fp.cy}) rotate(${fp.rot})`}>
                  {p.extras.map((r, i) => (
                    <rect key={i} x={r.x1} y={r.y1} width={r.x2 - r.x1} height={r.y2 - r.y1} rx={3} fill={fill} className="furn-body" strokeWidth={(sel ? 2.2 : 1.1) * k} />
                  ))}
                  {p.def.round ? (
                    <ellipse cx={0} cy={0} rx={fp.w / 2} ry={fp.d / 2} fill={p.def.rug && fill === p.def.color ? '#d8c49a' : fill} className="furn-body" strokeWidth={(sel ? 2.2 : 1.1) * k} />
                  ) : (
                    <rect x={-fp.w / 2} y={-fp.d / 2} width={fp.w} height={fp.d} fill={p.def.id === 'rug' ? (p.opts.pattern === 'persian' ? '#c9a28f' : 'url(#rug)') : fill} className="furn-body" strokeWidth={(sel ? 2.2 : 1.1) * k} />
                  )}
                  {p.def.id === 'rug' && p.opts.pattern === 'persian' && (
                    <g pointerEvents="none" stroke="#c9a28f" strokeWidth={1.2}>
                      <rect x={-fp.w / 2 + 28} y={-fp.d / 2 + 28} width={fp.w - 56} height={fp.d - 56} fill="#2f453d" fillOpacity={0.7} />
                      <rect x={-fp.w / 2 + 6} y={-fp.d / 2 + 6} width={fp.w - 12} height={fp.d - 12} fill="none" stroke="#5d6d66" />
                      {[-0.24, 0, 0.24].map((u) => <ellipse key={u} cx={fp.w * u} rx={fp.w * 0.07} ry={fp.d * 0.12} fill="#c9a28f" />)}
                    </g>
                  )}
                  {p.def.category === 'plants' && !p.def.wallMounted && <circle r={Math.min(fp.w, fp.d) * 0.22} className="pot" strokeWidth={k} />}
                  {!p.def.rug && !p.def.curtain && !p.def.round && <line x1={-fp.w / 2 + 2} y1={fp.d / 2 - 2.5 * k} x2={fp.w / 2 - 2} y2={fp.d / 2 - 2.5 * k} className="front-line" strokeWidth={3 * k} />}
                  {doorSeams(p.def.id, fp.w).map((x) => <line key={x} x1={x} y1={fp.d / 2 - 6} x2={x} y2={fp.d / 2} className="seam" strokeWidth={k} />)}
                  {p.def.id === 'bed' && (
                    <>
                      <rect x={-fp.w / 2 + 6} y={-fp.d / 2 + 12} width={fp.w / 2 - 10} height={34} rx={6} className="pillow" strokeWidth={k} />
                      <rect x={4} y={-fp.d / 2 + 12} width={fp.w / 2 - 10} height={34} rx={6} className="pillow" strokeWidth={k} />
                    </>
                  )}
                </g>
                {!p.def.curtain && !p.def.wallMounted && !p.def.onSurface && labelFits(p.poly, shortName(p.def.name), fs) && (
                  <text x={fp.cx} y={fp.cy} fontSize={fs} textAnchor="middle" dominantBaseline="middle" className="furn-label">
                    {shortName(p.def.name)}
                  </text>
                )}
              </g>
            );
          })}

          {/* where a piece dragged from the side panel would land */}
          {ghost && (
            <g className={`drop-ghost ${ghost.level}`}>
              {ghost.placed.polys.map((poly, i) => (
                <polygon key={i} points={ptsAttr(poly)} strokeWidth={2 * k} />
              ))}
              <text x={ghost.placed.fp.cx} y={ghost.placed.fp.cy} fontSize={fs} textAnchor="middle" dominantBaseline="middle">
                {shortName(ghost.placed.def.name)}
              </text>
            </g>
          )}

          {/* walls on top */}
          {A.walls.map((w) => (
            <rect key={w.id} x={w.x1} y={w.y1} width={w.x2 - w.x1} height={w.y2 - w.y1} className={w.exterior ? 'wall ext' : 'wall'} />
          ))}
          {A.windows.map((w) =>
            w.wall === 'n' ? (
              <g key={w.id} className="window">
                <rect x={w.x1} y={w.y1 + 8} width={w.x2 - w.x1} height={w.y2 - w.y1 - 16} className="win-frame" strokeWidth={k} />
                <line x1={w.x1} y1={(w.y1 + w.y2) / 2} x2={w.x2} y2={(w.y1 + w.y2) / 2} className="win-glass" strokeWidth={2 * k} />
                <line x1={(w.x1 + w.x2) / 2} y1={w.y1 + 8} x2={(w.x1 + w.x2) / 2} y2={w.y2 - 8} className="win-glass" strokeWidth={k} />
              </g>
            ) : (
              <g key={w.id} className="window">
                <rect x={w.x1 + 8} y={w.y1} width={w.x2 - w.x1 - 16} height={w.y2 - w.y1} className="win-frame" strokeWidth={k} />
                <line x1={(w.x1 + w.x2) / 2} y1={w.y1} x2={(w.x1 + w.x2) / 2} y2={w.y2} className="win-glass" strokeWidth={2 * k} />
                {!w.single && <line x1={w.x1 + 8} y1={(w.y1 + w.y2) / 2} x2={w.x2 - 8} y2={(w.y1 + w.y2) / 2} className="win-glass" strokeWidth={k} />}
              </g>
            ),
          )}

          {/* selection: rotate handle + clearances */}
          {single && !dragging && (() => {
            const fp = single.fp;
            const off = fp.d / 2 + 22 * k;
            const c = Math.cos((fp.rot * Math.PI) / 180);
            const s = Math.sin((fp.rot * Math.PI) / 180);
            const hx = fp.cx - off * s;
            const hy = fp.cy + off * c;
            return (
              <g className="rot-handle" onPointerDown={(e) => onRotateDown(e, single.uid)}>
                <line x1={fp.cx - (fp.d / 2) * s} y1={fp.cy + (fp.d / 2) * c} x2={hx} y2={hy} strokeWidth={k} />
                <circle cx={hx} cy={hy} r={7 * k} strokeWidth={1.5 * k} />
                <text x={hx} y={hy} fontSize={fs * 0.9} textAnchor="middle" dominantBaseline="central">⟳</text>
              </g>
            );
          })()}
          {gapLines.map((g) => {
            const mx = (g.from[0] + g.to[0]) / 2;
            const my = (g.from[1] + g.to[1]) / 2;
            const vertical = g.dir === 'n' || g.dir === 's';
            return (
              <g key={g.dir} className="gap">
                <line x1={g.from[0]} y1={g.from[1]} x2={g.to[0]} y2={g.to[1]} strokeWidth={k} markerStart="" />
                <line x1={g.to[0] - (vertical ? 5 * k : 0)} y1={g.to[1] - (vertical ? 0 : 5 * k)} x2={g.to[0] + (vertical ? 5 * k : 0)} y2={g.to[1] + (vertical ? 0 : 5 * k)} strokeWidth={k} />
                <rect x={mx - 17 * k} y={my - 7.5 * k} width={34 * k} height={15 * k} rx={3 * k} className="gap-bg" />
                <text x={mx} y={my} fontSize={fs * 0.95} textAnchor="middle" dominantBaseline="central" className={g.dist < 60 ? 'tight' : ''}>
                  {Math.round(g.dist)}
                </text>
              </g>
            );
          })}

          {/* scale bar + north arrow */}
          <g className="scalebar" transform="translate(0, 745)">
            <rect x={0} y={0} width={50} height={5} fill="#333" />
            <rect x={50} y={0} width={50} height={5} fill="#fff" stroke="#333" strokeWidth={k} />
            <text x={0} y={18} fontSize={fs}>0</text>
            <text x={100} y={18} fontSize={fs} textAnchor="middle">1 m</text>
          </g>
          <g className="north" transform="translate(690, -60)">
            <path d={`M0 ${-14 * k * 1.5} L${7 * k * 1.5} ${10 * k * 1.5} L0 ${5 * k * 1.5} L${-7 * k * 1.5} ${10 * k * 1.5}Z`} fill="#333" />
            <text x={0} y={22 * k * 1.5} fontSize={fs} textAnchor="middle">N</text>
          </g>
          <text x={-30} y={-48} fontSize={fs} className="view-label">Station / view ↑</text>
        </g>
      </svg>
      {placed.length === 0 && !ghost && (
        <div className="plan-empty">
          <b>This room is empty</b>
          <span>Drag furniture from the panel on the left onto the plan</span>
        </div>
      )}
      <div className="plan-hud">
        <button onClick={fit} title="Fit to view">⤢ Fit</button>
        <span>Drag to move · drag pieces in from the catalog · ⟳ or R to rotate · Shift-click multi-select · Ctrl+D duplicate · Alt = no snap · double-click = walk here</span>
      </div>
    </div>
  );
}

function round(v: number) {
  return Math.round(v * 2) / 2;
}

function labelFits(poly: Pt[], label: string, fs: number) {
  const b = polyBounds(poly);
  return b.x2 - b.x1 > label.length * fs * 0.62 + fs && b.y2 - b.y1 > fs * 1.2;
}

export function shortName(n: string) {
  return n.replace(/\s*\(.*\)/, '').replace('BESTÅ ', '').replace(/,.*$/, '');
}
