import { ribbedCabinet } from './owned';
import { backOption, box, bookRow, bookStack, candle, COL, colorOption, cushion, cyl, disc, frame, plant, rand, shade, sph, statue, SWATCH, throwBlanket, vase, workstation } from './parts';
import type { FurnitureDef, Part } from './types';

/*
 * Ideas: pieces you don't own (yet), in the same cozy palette as your furniture:
 * dark walnut, black metal, warm fabrics, ceramics and plenty of plants.
 * Scalable pieces (tables, shelves, cabinets, desks, rugs) have one model with a size range.
 */

const W = COL.walnut;

/** A moulding that follows a curve on a front face at depth y: short bars from point to point (x, z). */
function moulding(pts: [number, number][], y: number, t: number, depth: number, color: string): Part[] {
  return pts.slice(1).map(([x2, z2], i) => {
    const [x1, z1] = pts[i];
    const len = Math.hypot(x2 - x1, z2 - z1) + t * 0.4;
    return box((x1 + x2) / 2, y, (z1 + z2) / 2 - t / 2, len, depth, t, color, 'wood', { ry: Math.atan2(z2 - z1, x2 - x1) });
  });
}

/** Louis XV style sideboard: a centre section that stands forward, carved doors, a scalloped apron and curved legs. */
function carvedSideboard(w: number, d: number, h: number): Part[] {
  const C = { body: '#7a3319', dark: '#5c2412', carve: '#8f4220', panel: '#b86f35' };
  const out: Part[] = [];
  const leg = 15; // floor to underside of the apron's top edge
  const top = h - 3;
  const cw = w * 0.46; // centre section
  const sw = (w - 4 - cw) / 2; // side sections
  const back = -d / 2;
  const fs = d / 2 - 7; // front of the side sections
  const fc = d / 2 - 2; // front of the centre section

  out.push(box(0, (back + fs) / 2, leg, w - 4, fs - back, top - leg, C.body, 'wood'));
  out.push(box(0, (back + fc) / 2, leg, cw, fc - back, top - leg, C.body, 'wood'));
  // moulded top in two steps, following the centre section
  for (const [z, t, o, col] of [[top - 1.5, 1.6, 0.8, C.dark], [top, 3, 2, C.body]] as const) {
    out.push(box(0, (back + fs + o) / 2, z, w - 4 + 2 * o, fs + o - back, t, col, 'wood'));
    out.push(box(0, (back + fc + o) / 2, z, cw + 2 * o, fc + o - back, t, col, 'wood'));
  }

  // cabriole legs: a full knee, a slim ankle and a small scroll foot
  const cabriole = (x: number, y: number) => {
    out.push(sph(x, y - 1, leg - 6, 6.5, 6.5, 10, C.body, 'wood'));
    out.push(cyl(x, y - 1.6, 1.5, 2.8, leg - 4, C.body, 'wood', 1.6));
    out.push(sph(x, y - 0.6, 0, 4.4, 5.2, 3.4, C.dark, 'wood'));
  };
  for (const s of [-1, 1]) {
    cabriole(s * (w / 2 - 5.2), fs - 2);
    cabriole(s * (cw / 2 - 3), fc - 2);
    out.push(box(s * (w / 2 - 4.2), back + 2.2, 0, 4, 4, leg, C.body, 'wood'));
  }

  // scalloped apron under a section, lowest at the sides and at a carved shell in the middle
  const apron = (x: number, aw: number, y: number) => {
    const n = 20;
    const dip = (u: number) => 2 + 3.2 * Math.abs(Math.cos(u * Math.PI * 1.5)) ** 1.5 + (Math.abs(u) > 0.8 ? 1.5 : 0);
    const edge: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      out.push(box(x + (u * aw) / 2, y - 1, leg - dip(u), aw / n + 0.1, 2, dip(u) + 0.5, C.body, 'wood'));
      edge.push([x + (u * aw) / 2, leg - dip(u) + 0.4]);
    }
    out.push(...moulding(edge, y + 0.2, 0.9, 0.8, C.carve));
    out.push(sph(x, y + 0.2, leg - 3.6, 6, 1.6, 4, C.carve, 'wood'));
  };

  const door = (x: number, dw: number, z: number, dh: number, y: number) => {
    out.push(box(x, y + 0.3, z, dw, 1.4, dh, C.body, 'wood'));
    const pw = dw - 9;
    const pz = z + 5;
    const ph = dh - 9;
    out.push(box(x, y + 0.8, pz, pw, 1, ph, C.panel, 'wood'));
    // raised moulding on three sides, a double swag above
    for (const s of [-1, 1]) out.push(box(x + (s * pw) / 2, y + 1.2, pz, 1.3, 1.4, ph - 5, C.carve, 'wood'));
    out.push(box(x, y + 1.2, pz - 0.6, pw + 1.3, 1.4, 1.3, C.carve, 'wood'));
    const zt = pz + ph;
    for (const s of [-1, 1]) {
      const swag: [number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        swag.push([x + (s * pw * u) / 2, zt - 1 - 5 * u + 3 * Math.sin(u * Math.PI * 2 - 0.4)]);
      }
      out.push(...moulding(s > 0 ? swag : swag.reverse(), y + 1.4, 1.8, 1.6, C.carve));
      out.push(sph(x + s * 4, y + 1.6, zt - 5.5, 5, 1.8, 3, C.carve, 'wood', { ry: s * 0.6 }));
    }
    // rosette with a small drop below
    out.push(disc(x, y + 1.8, zt - 6, 6, 1.4, C.carve, 'wood'));
    out.push(sph(x, y + 2.4, zt - 4.6, 3.2, 1.6, 3.2, C.dark, 'wood'));
    out.push(sph(x, y + 1.4, zt - 10, 2.4, 1.4, 4.6, C.carve, 'wood'));
  };
  const plate = (x: number, y: number, z: number, pw: number, ph: number) => out.push(box(x, y, z, pw, 0.4, ph, COL.brass, 'brass'));

  const dz = leg + 2;
  const full = top - 3 - dz;
  for (const s of [-1, 1]) {
    const x = s * (cw / 2 + sw / 2);
    door(x, sw - 3, dz, full, fs);
    plate(x - s * (sw / 2 - 3.6), fs + 1.2, dz + full * 0.5, 1.4, 7); // keyhole on the centre side
    for (const k of [0.14, 0.8]) out.push(cyl(x + s * (sw / 2 - 1.2), fs + 1, dz + full * k, 1.1, 6, COL.brass, 'brass')); // hinges
    apron(x, sw - 4, fs);
  }
  const drawer = Math.min(15, full * 0.22);
  const half = (cw - 5) / 2;
  for (const s of [-1, 1]) {
    const x = s * (half / 2 + 0.5);
    door(x, half - 0.5, dz, full - drawer - 1.5, fc);
    plate(x - s * (half / 2 - 2.6), fc + 1.2, dz + full * 0.38, 1.4, 7);
    const z = dz + full - drawer;
    out.push(box(x, fc + 0.3, z, half - 0.5, 1.4, drawer, C.body, 'wood'));
    out.push(box(x, fc + 0.7, z + 2, half - 5, 1.2, drawer - 4, C.carve, 'wood'));
    out.push(box(x, fc + 0.9, z + 3.2, half - 7.4, 1.2, drawer - 6.4, C.panel, 'wood'));
    plate(x, fc + 1.6, z + drawer / 2 - 1.4, 9, 2.8);
    out.push(cyl(x, fc + 2.2, z + drawer / 2 - 3, 1, 6, COL.brass, 'brass', 1, { ry: Math.PI / 2 }));
  }
  apron(0, cw - 8, fc);
  return out;
}

/**
 * A folding screen of n hinged panels standing in a zigzag. w = footprint width, d = zigzag depth
 * (make it small for a nearly flat screen). panel(m, pw, H) adds the parts of one panel through m(u, z, len, h, color, mat, depth),
 * where u runs along the panel from -pw/2 to pw/2.
 */
/** Frames for a gallery wall filling w × h (cm), front face at +y. */
function galleryWall(w: number, d: number, h: number, o: Record<string, string>): Part[] {
  const r = rand(97 * Number(o.seed ?? 1) + 13);
  // Loose, random hang: frames of mixed sizes and shapes dropped at random spots, biggest first,
  // keeping a few cm between neighbours. No rows, no columns.
  const gap = 4;
  const cells: [number, number, number, number][] = []; // x, z (bottom-left), width, height
  const shapes = [
    [0.75, 1], [1, 0.75], [1, 1], [0.7, 1], [1, 0.7], [0.6, 0.85], [0.8, 0.6],
  ];
  const scale = Math.min(48, Math.max(22, Math.sqrt(w * h) * 0.38));
  const sizes: [number, number][] = [];
  const n = Math.max(4, Math.round((w * h) / 900));
  for (let i = 0; i < n * 3; i++) {
    const [sx, sz] = shapes[Math.floor(r() * shapes.length)];
    const k = scale * (0.4 + r() * 0.65);
    sizes.push([Math.max(12, sx * k), Math.max(12, sz * k)]);
  }
  sizes.sort((p, q) => q[0] * q[1] - p[0] * p[1]);
  const free = (x: number, z: number, cw: number, ch: number) =>
    cells.every(([px, pz, pw, ph]) => x + cw + gap <= px || px + pw + gap <= x || z + ch + gap <= pz || pz + ph + gap <= z);
  for (const [cw0, ch0] of sizes) {
    const cw = Math.min(cw0, w);
    const ch = Math.min(ch0, h);
    // bias towards the middle so the cluster has a soft, organic edge
    for (let t = 0; t < 60; t++) {
      const x = (w - cw) * (0.5 + (r() + r() - 1) * 0.6);
      const z = (h - ch) * (0.5 + (r() + r() - 1) * 0.6);
      if (free(x, z, cw, ch)) {
        cells.push([x, z, cw, ch]);
        break;
      }
    }
  }
  const frameCols = ['#1c1c1e', '#5b3a26', '#b48858', '#efebe4', '#b8913f'];
  const art = [COL.terracotta, COL.sage, COL.mustard, COL.navy, COL.dustyPink, COL.rust, COL.charcoal, '#6e7f86', COL.cream, COL.linen];
  const out: Part[] = [];
  cells.forEach(([cx, cz, cw, ch], i) => {
    const fc = o.mix === 'mixed' ? frameCols[Math.floor(r() * frameCols.length)] : (o.color ?? COL.black);
    const x = cx + cw / 2 - w / 2;
    const b = Math.min(2.5, Math.min(cw, ch) * 0.08); // frame moulding
    out.push(box(x, 0, cz, cw, d, ch, fc, fc === '#b8913f' ? 'brass' : 'paint'));
    const mat = r() < 0.55; // passe-partout
    const pw = cw - 2 * b;
    const ph = ch - 2 * b;
    const y = d / 2 + 0.15;
    const ax = x;
    let az = cz + b;
    let aw = pw;
    let ah = ph;
    if (mat) {
      out.push(box(x, y, cz + b, pw, 0.3, ph, '#f4f0e8', 'paint'));
      const m = Math.min(pw, ph) * 0.18;
      aw = pw - 2 * m;
      ah = ph - 2 * m;
      az = cz + b + m;
    }
    const bg = art[Math.floor(r() * art.length)];
    out.push(box(ax, y + 0.15, az, aw, 0.3, ah, bg, 'paint'));
    // a simple motif: a blob, a stripe or a second colour field
    const fg = art[(art.indexOf(bg) + 1 + Math.floor(r() * (art.length - 1))) % art.length];
    const kind = (i + Math.floor(r() * 3)) % 3;
    if (kind === 0) out.push(sph(ax + (r() - 0.5) * aw * 0.3, y + 0.35, az + ah * (0.2 + r() * 0.25), aw * 0.5, 0.3, ah * 0.45, fg, 'paint'));
    else if (kind === 1) out.push(box(ax, y + 0.35, az + ah * (0.25 + r() * 0.3), aw * 0.75, 0.3, Math.max(1, ah * 0.08), fg, 'paint'));
    else out.push(box(ax - aw * 0.2, y + 0.35, az, aw * 0.4, 0.3, ah * (0.4 + r() * 0.4), fg, 'paint'));
  });
  return out;
}

type PanelPart = (u: number, z: number, len: number, h: number, color: string, mat?: Part['mat'], depth?: number, y?: number) => void;
function foldingScreen(w: number, d: number, n: number, panel: (m: PanelPart, pw: number, i: number) => void): Part[] {
  const out: Part[] = [];
  const dx = w / n;
  const dd = Math.max(0, d - 3);
  for (let i = 0; i < n; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const th = Math.atan2(s * dd, dx);
    const pw = Math.hypot(dx, dd);
    const cx = -w / 2 + dx * (i + 0.5);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    panel(
      (u, z, len, h, color, mat = 'wood', depth = 2.5, y = 0) =>
        out.push(box(cx + u * c - y * sn, u * sn + y * c, z, len, depth, h, color, mat, { rz: th })),
      pw,
      i,
    );
  }
  return out;
}
const DW = COL.darkWalnut;

const legs4 = (w: number, d: number, h: number, t: number, color: string, inset = 3, mat: Part['mat'] = 'wood', taper = 1): Part[] =>
  [-1, 1].flatMap((sx) => [-1, 1].map((sy) => (taper === 1 ? box(sx * (w / 2 - inset - t / 2), sy * (d / 2 - inset - t / 2), 0, t, t, h, color, mat) : cyl(sx * (w / 2 - inset - t / 2), sy * (d / 2 - inset - t / 2), 0, t, h, color, mat, taper))));

/** Leafy canopy made of overlapping blobs. */
function foliage(cx: number, cy: number, z: number, w: number, h: number, seed: number, n = 14, big = false): Part[] {
  const r = rand(seed);
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const rr = (w / 2) * Math.sqrt(r()) * 0.75;
    const s = (big ? 0.42 : 0.3) * w * (0.6 + r() * 0.5);
    out.push(
      sph(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z + r() * h * 0.85, s, s * (big ? 0.35 : 0.9), s * (big ? 0.8 : 0.85), [COL.leaf, COL.leafLight, COL.leafDark][i % 3], 'leaf', big ? { rz: a, rx: (r() - 0.5) * 1.2 } : {}),
    );
  }
  return out;
}

// ── IKEA KALLAX ──────────────────────────────────────────────────────────
const KALLAX_FINISH = [
  { value: '#f1f0ec', label: 'White' },
  { value: '#2e2724', label: 'Black-brown' },
  { value: '#d9c4a0', label: 'White stained oak effect' },
  { value: '#8d8c89', label: 'Grey' },
];

/** Centre x, bottom z, width and height of every KALLAX compartment, bottom row first. The number of compartments follows the size (35 cm steps). */
function kallaxCells(w: number, h: number) {
  const T = 4; // thick outer frame
  const t = 1.6; // thin inner shelves
  const count = (v: number) => Math.max(1, Math.round((v - 2 * T + t) / 35.1));
  const nx = count(w);
  const nz = count(h);
  const cw = (w - 2 * T - (nx - 1) * t) / nx;
  const ch = (h - 2 * T - (nz - 1) * t) / nz;
  const cells: { x: number; z: number; k: number }[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cells.push({ x: -w / 2 + T + i * (cw + t) + cw / 2, z: T + j * (ch + t), k: i + j * nx });
  return { T, t, cw, ch, cells, nx, nz };
}

/** Compartments that get an insert: about half of them, from the bottom up, never the whole unit. */
const kallaxFilled = (o: Record<string, string>, k: number, n: number) => o.inserts !== 'open' && k < Math.max(1, Math.floor(n / 2));

const KALLAX_SIZES: [label: string, w: number, h: number][] = [
  ['1×2', 42, 77],
  ['1×4', 42, 147],
  ['2×2', 77, 77],
  ['2×3', 77, 112],
  ['2×4', 77, 147],
  ['4×2', 147, 77],
  ['3×4', 112, 147],
  ['4×4', 147, 147],
  ['5×5', 182, 182],
];

/** IKEA KALLAX in all its sizes (columns × rows). Inserts fill the lower half. */
const KALLAX: FurnitureDef = {
  id: 'kallax',
  name: 'KALLAX shelf',
  category: 'storage',
  owned: false,
  product: 'IKEA KALLAX shelving unit',
  photos: [],
  dims: { w: 77, d: 39, h: 147 },
  status: 'estimate',
  note: 'Pick a version (columns × rows), or drag the sliders: compartments are added in 35 cm steps. Open at the back. Boxes or doors go in the lower compartments. Finishes differ per size and country, so check IKEA.',
  color: '#f1f0ec',
  resize: { w: [42, 182], h: [42, 182] },
  options: [
    { id: 'version', label: 'Version', default: '2×4', choices: KALLAX_SIZES.map(([label, w, h]) => ({ value: label, label, size: { w, h } })) },
    colorOption(KALLAX_FINISH, '#f1f0ec', 'Finish'),
    {
      id: 'inserts',
      label: 'Inserts',
      default: 'open',
      choices: [
        { value: 'open', label: 'Open' },
        { value: 'boxes', label: 'Boxes' },
        { value: 'doors', label: 'Doors' },
      ],
    },
  ],
  build: ({ w, d, h }, o) => {
    const { T, t, cw, ch, cells, nx, nz } = kallaxCells(w, h);
    const mat = o.color === '#d9c4a0' || o.color === '#2e2724' ? 'wood' : 'paint';
    const out: Part[] = [box(0, 0, 0, w, d, T, o.color, mat), box(0, 0, h - T, w, d, T, o.color, mat)];
    for (const s of [-1, 1]) out.push(box(s * (w / 2 - T / 2), 0, T, T, d, h - 2 * T, o.color, mat));
    for (let i = 1; i < nx; i++) out.push(box(-w / 2 + T + i * (cw + t) - t / 2, 0, T, t, d - 0.6, h - 2 * T, o.color, mat));
    for (let j = 1; j < nz; j++) out.push(box(0, 0, T + j * (ch + t) - t, w - 2 * T, d - 0.8, t, o.color, mat));
    for (const { x, z, k } of cells) {
      if (!kallaxFilled(o, k, nx * nz)) continue;
      if (o.inserts === 'boxes') {
        out.push(box(x, 0, z, cw - 1.2, d - 3, ch - 1.5, k % 2 ? COL.linen : '#7d7a74', 'fabric'));
        out.push(box(x, d / 2 - 1.3, z + ch * 0.68, 8, 0.6, 2.2, '#3a3835', 'fabric'));
      } else {
        out.push(box(x, 0, z, cw - 0.4, d - 2, ch - 0.4, shade(o.color, -0.06), mat));
        out.push(cyl(x + cw / 2 - 4, d / 2 - 0.9, z + ch / 2 - 1.2, 2.2, 2.4, COL.anthracite, 'metal', 1, { rx: Math.PI / 2 }));
      }
    }
    return out;
  },
  decor: ({ w, d, h }, o) => {
    const { cw, ch, cells, nx, nz } = kallaxCells(w, h);
    const out: Part[] = [];
    for (const { x, z, k } of cells) {
      if (kallaxFilled(o, k, nx * nz)) continue;
      const pick = (k * 3 + Math.floor(k / nx)) % 5;
      if (pick === 0 || pick === 3) out.push(...bookRow(x - cw / 2 + 1, x + cw / 2 - 1, 1, z, d - 10, ch - 6, 500 + k * 7, 0.85));
      else if (pick === 1) out.push(...plant(x, 0, z, 0.75, 520 + k, COL.potTerracotta));
      else if (pick === 2) out.push(...bookStack(x, 0, z, 4, 540 + k));
      else out.push(...statue(x, 0, z, 1, '#9a7a44'));
    }
    return out;
  },
};

export const CATALOG: FurnitureDef[] = [
  // ───────────── Tables ─────────────
  {
    id: 'dining-table',
    name: 'Dining table, dark wood',
    category: 'tables',
    owned: false,
    photos: [],
    dims: { w: 160, d: 90, h: 75 },
    status: 'estimate',
    note: 'Scalable: 120–240 long. Allow ~75 cm behind each chair to pull it out.',
    color: '#5b3a26',
    resize: { w: [100, 240], d: [70, 110], h: [72, 78] },
    build: ({ w, d, h }) => [...legs4(w, d, h - 4, 7, DW, 6), box(0, 0, h - 10, w - 16, d - 16, 6, DW, 'wood'), box(0, 0, h - 4, w, d, 4, DW, 'wood')],
    decor: ({ w, h }) => [
      box(0, 0, h, Math.min(w - 40, 140), 34, 0.4, COL.linen, 'fabric'),
      ...vase(0, 0, h + 0.4, 0.9, COL.potWhite),
      ...candle(-24, 4, h + 0.4, 16, '#f2ede2'),
      ...candle(-32, -4, h + 0.4, 11, '#f2ede2'),
      cyl(26, 2, h + 0.4, 26, 6, '#c9b48a', 'ceramic', 1.5),
      sph(22, 2, h + 4, 7, 7, 7, '#d4a03c', 'ceramic'),
      sph(29, 5, h + 4, 7, 7, 7, '#b5653a', 'ceramic'),
    ],
  },
  {
    id: 'round-table',
    name: 'Round dining table',
    category: 'tables',
    owned: false,
    photos: [],
    dims: { w: 110, d: 110, h: 75 },
    status: 'estimate',
    note: 'Scalable: Ø 80–130. A round table seats 4 in less space and has no corners to bump into.',
    color: '#5b3a26',
    round: true,
    resize: { w: [80, 130] },
    build: ({ w, h }) => [cyl(0, 0, 0, w * 0.45, 3, DW, 'wood'), cyl(0, 0, 3, 14, h - 8, DW, 'wood', 0.7), cyl(0, 0, h - 5, w * 0.5, 2, DW, 'wood'), cyl(0, 0, h - 3.5, w, 3.5, DW, 'wood')],
    decor: ({ h }) => [...vase(0, 0, h, 0.8, COL.sage), ...candle(18, -10, h, 12, '#efe8dc')],
  },
  {
    id: 'side-table',
    name: 'Side table, round',
    category: 'tables',
    owned: false,
    photos: [],
    dims: { w: 45, d: 45, h: 50 },
    status: 'estimate',
    color: '#5b3a26',
    round: true,
    build: ({ w, h }) => [cyl(0, 0, 0, w * 0.7, 2, DW, 'wood'), cyl(0, 0, 2, 7, h - 5, DW, 'wood'), cyl(0, 0, h - 3, w, 3, DW, 'wood')],
    decor: ({ h }) => [...plant(-6, 0, h, 0.8, 11, COL.potTerracotta), ...bookStack(8, 4, h, 2, 9, 16, 12)],
  },
  {
    id: 'coffee-walnut',
    name: 'Coffee table, walnut',
    category: 'tables',
    owned: false,
    photos: [],
    dims: { w: 110, d: 60, h: 40 },
    status: 'estimate',
    note: 'Scalable alternative to the glass-block table.',
    color: '#5b3a26',
    resize: { w: [70, 140], d: [45, 80], h: [35, 48] },
    build: ({ w, d, h }) => [...legs4(w, d, h, 5, DW, 5, 'wood', 0.7), box(0, 0, h - 3.5, w, d, 3.5, W, 'wood'), box(0, 0, 10, w - 14, d - 14, 2, W, 'wood')],
    decor: ({ w, h }) => [...bookStack(-w / 4, 0, h, 3, 13), cyl(w / 5, 2, h, 20, 4, '#3a3a3a', 'ceramic', 1.3), ...candle(w / 5, 2, h + 1, 7, '#f3eee3')],
  },

  // ───────────── Seating ─────────────
  {
    id: 'dining-chair',
    name: 'Dining chair, wood',
    category: 'seating',
    owned: false,
    photos: [],
    dims: { w: 45, d: 50, h: 82 },
    status: 'estimate',
    color: '#5b3a26',
    build: ({ w, d, h }) => [
      ...legs4(w, d, 44, 3.5, DW, 1.5, 'wood', 0.75),
      box(0, 0, 42, w, d, 3, DW, 'wood'),
      cyl(-w / 2 + 3, -d / 2 + 3, 45, 3, h - 45, DW, 'wood'),
      cyl(w / 2 - 3, -d / 2 + 3, 45, 3, h - 45, DW, 'wood'),
      box(0, -d / 2 + 3, h - 14, w - 4, 2.5, 12, DW, 'wood', { rx: 0.08 }),
      box(0, -d / 2 + 3, 60, w - 4, 2, 3, DW, 'wood'),
    ],
    decor: ({ w }) => [box(0, 2, 45, w - 6, 38, 3, COL.linen, 'fabric')],
  },
  {
    id: 'dining-chair-uph',
    name: 'Dining chair, upholstered',
    category: 'seating',
    owned: false,
    photos: [],
    dims: { w: 48, d: 55, h: 84 },
    status: 'estimate',
    color: '#8a9a7b',
    options: [colorOption(SWATCH.fabric, '#8a9a7b')],
    build: ({ w, d, h }, o) => [
      ...legs4(w, d, 42, 3.5, '#1c1c1e', 2, 'metal', 0.8),
      box(0, 2, 40, w, d - 4, 8, o.color, 'fabric'),
      box(0, -d / 2 + 4, 48, w - 2, 7, h - 48, o.color, 'fabric', { rx: -0.1 }),
    ],
  },
  {
    id: 'armchair',
    name: 'Lounge armchair',
    category: 'seating',
    owned: false,
    photos: [],
    dims: { w: 80, d: 82, h: 80 },
    status: 'estimate',
    note: 'A reading chair, e.g. by the window or in the bedroom.',
    color: '#b5654a',
    options: [colorOption(SWATCH.fabric)],
    build: ({ w, d, h }, o) => [
      ...legs4(w, d, 14, 4, W, 6, 'wood', 0.6),
      box(0, 2, 14, w - 4, d - 4, 20, o.color, 'fabric'),
      box(0, 6, 34, w - 26, d - 20, 10, shade(o.color, 0.08), 'fabric'),
      box(-w / 2 + 8, 0, 14, 12, d - 6, 44, o.color, 'fabric'),
      box(w / 2 - 8, 0, 14, 12, d - 6, 44, o.color, 'fabric'),
      box(0, -d / 2 + 9, 14, w - 6, 16, h - 14, o.color, 'fabric', { rx: -0.12 }),
    ],
    decor: ({ w, d }) => [cushion(0, -d / 2 + 22, 44, 36, COL.cream, -0.35), box(w / 2 - 8, 6, 58, 14, 40, 2.5, '#e2d6c2', 'fabric')],
  },
  {
    id: 'pouf',
    name: 'Pouf, knitted',
    category: 'seating',
    owned: false,
    photos: [],
    dims: { w: 50, d: 50, h: 40 },
    status: 'estimate',
    color: '#d9cfbf',
    round: true,
    options: [colorOption(SWATCH.fabric, '#d9cfbf')],
    build: ({ w, h }, o) => [cyl(0, 0, 0, w, h - 0.5, o.color, 'fabric', 0.95), cyl(0, 0, h - 1, w * 0.86, 1.5, shade(o.color, -0.06), 'fabric')],
  },

  // ───────────── Storage & shelves ─────────────
  {
    id: 'bookcase',
    name: 'Bookcase, open',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 80, d: 30, h: 180 },
    status: 'estimate',
    note: 'Scalable: width 40–200, height 80–220. Shelves are spaced ~35 cm apart.',
    color: '#5b3a26',
    resize: { w: [40, 200], d: [25, 40], h: [80, 220] },
    options: [backOption('yes')],
    build: ({ w, d, h }, o) => {
      const t = 2.4;
      const n = Math.max(2, Math.round((h - 6) / 36));
      const out: Part[] = [box(-w / 2 + t / 2, 0, 0, t, d, h, W, 'wood'), box(w / 2 - t / 2, 0, 0, t, d, h, W, 'wood'), box(0, 0, 0, w, d, 6, DW, 'wood')];
      if (o.back !== 'none') out.push(box(0, -d / 2 + 0.6, 6, w - 2 * t, 1.2, h - 6, DW, 'wood'));
      for (let i = 0; i <= n; i++) out.push(box(0, 0, 6 + ((h - 6 - t) * i) / n, w - 2 * t, d, t, W, 'wood'));
      // vertical dividers on wide cases
      const bays = Math.max(1, Math.round(w / 80));
      for (let b = 1; b < bays; b++) out.push(box(-w / 2 + (w * b) / bays, 0, 6, t, d, h - 6, W, 'wood'));
      return out;
    },
    decor: ({ w, d, h }) => {
      const t = 2.4;
      const n = Math.max(2, Math.round((h - 6) / 36));
      const gap = (h - 6 - t) / n;
      const bays = Math.max(1, Math.round(w / 80));
      const bw = w / bays;
      const out: Part[] = [];
      for (let b = 0; b < bays; b++) {
        const x0 = -w / 2 + b * bw + t + 1;
        const x1 = x0 + bw - 2 * t - 2;
        for (let i = 0; i < n; i++) {
          const z = 6 + gap * i + t;
          const kind = (i + b * 2) % 4;
          if (kind === 0 || kind === 2) out.push(...bookRow(x0, x1, d / 2 - 3, z, d - 8, Math.min(gap - 4, 26), 100 + i * 7 + b, kind === 0 ? 0.85 : 0.55));
          if (kind === 2) out.push(...statue(x1 - 8, 0, z, 0.9, i % 2 ? '#e9e4da' : '#9a7a44'));
          if (kind === 1) out.push(...plant((x0 + x1) / 2 - 8, 0, z, 0.9, 50 + i, i % 2 ? COL.potTerracotta : COL.potWhite), ...bookStack(x1 - 12, 2, z, 3, 60 + i, 18, 14));
          if (kind === 3) out.push(...vase(x0 + 10, 0, z, Math.min(0.6, (gap - 4) / 60), COL.potWhite), ...frame((x0 + x1) / 2 + 8, -d / 2 + 6, z, 22, Math.min(gap - 6, 28), '#c58a5a'));
        }
      }
      out.push(...plant(-w / 4, 0, h, 1.1, 3, COL.potTerracotta));
      return out;
    },
  },
  {
    id: 'cube-shelf',
    name: 'Cube shelf',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 77, d: 39, h: 147 },
    status: 'estimate',
    note: 'Scalable in steps of 35 cm cubes (KALLAX-style). Also works lying down as a bench/TV unit.',
    color: '#4a2f22',
    resize: { w: [42, 182], h: [42, 182] },
    options: [backOption('none')],
    build: ({ w, d, h }, o) => {
      const t = 3.5;
      const cx = Math.max(1, Math.round((w - t) / 36.5));
      const cz = Math.max(1, Math.round((h - t) / 36.5));
      const out: Part[] = [];
      if (o.back === 'yes') out.push(box(0, -d / 2 + 0.5, t, w - 2 * t, 1, h - 2 * t, DW, 'wood'));
      for (let i = 0; i <= cx; i++) out.push(box(-w / 2 + t / 2 + ((w - t) * i) / cx, 0, 0, t, d, h, DW, 'wood'));
      for (let j = 0; j <= cz; j++) out.push(box(0, 0, ((h - t) * j) / cz, w, d, t, DW, 'wood'));
      return out;
    },
    decor: ({ w, d, h }) => {
      const t = 3.5;
      const cx = Math.max(1, Math.round((w - t) / 36.5));
      const cz = Math.max(1, Math.round((h - t) / 36.5));
      const cw = (w - t) / cx;
      const ch = (h - t) / cz;
      const out: Part[] = [];
      for (let i = 0; i < cx; i++)
        for (let j = 0; j < cz; j++) {
          const x = -w / 2 + t + cw * i + (cw - t) / 2;
          const z = ch * j + t;
          const k = (i * 3 + j * 5) % 5;
          if (k === 0) out.push(box(x, 1, z, cw - t - 2, d - 4, ch - t - 2, COL.linen, 'fabric'));
          else if (k === 1) out.push(...bookRow(x - (cw - t) / 2 + 1, x + (cw - t) / 2 - 1, d / 2 - 3, z, d - 8, ch - t - 6, 200 + i * 11 + j, 0.9));
          else if (k === 2) out.push(...plant(x, 0, z, 0.8, 300 + j, COL.potWhite));
          else if (k === 3) out.push(...statue(x, 0, z, 1, '#9a7a44'));
          else out.push(...bookStack(x, 0, z, 4, 400 + i + j, 22, 18));
        }
      return out;
    },
  },
  KALLAX,
  {
    id: 'sideboard',
    name: 'Sideboard, ribbed walnut',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 160, d: 42, h: 75 },
    status: 'estimate',
    note: 'Scalable. Matches the ribbed BESTÅ fronts. Nice under a mirror or as a dining room buffet.',
    color: '#6d5444',
    frontClearance: 40,
    resize: { w: [80, 240], h: [55, 90] },
    build: ({ w, d, h }) => {
      const n = Math.max(2, Math.round(w / 60));
      const out: Part[] = [...legs4(w, d, 12, 3, COL.black, 4, 'metal')];
      for (let i = 0; i < n; i++) out.push(...ribbedCabinet(-w / 2 + (w / n) * (i + 0.5), w / n, d, 12, h - 12, COL.anthracite, W));
      out.push(box(0, 0, h - 2, w, d, 2, COL.anthracite));
      return out;
    },
    decor: ({ w, h }) => [
      cyl(-w / 2 + 22, 0, h, 13, 20, '#d9cbb3', 'ceramic', 0.65),
      cyl(-w / 2 + 22, 0, h + 20, 30, 20, '#efe7d8', 'shade', 0.7),
      ...frame(-w / 2 + 52, -12, h, 34, 44, '#8a9a7b'),
      ...bookStack(0, 2, h, 3, 71),
      ...statue(16, 0, h + 7, 0.8, '#9a7a44'),
      ...plant(w / 2 - 22, 0, h, 1.2, 8, COL.potTerracotta),
    ],
  },
  {
    id: 'sideboard-carved',
    name: 'Carved sideboard, cherry',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 210, d: 52, h: 95 },
    status: 'estimate',
    note: 'Louis XV style buffet with carved doors, two drawers and curved legs. The size is estimated from a photo: measure it and adjust.',
    color: '#8f4a28',
    frontClearance: 50,
    resize: { w: [150, 260], d: [42, 65], h: [80, 110] },
    build: ({ w, d, h }) => carvedSideboard(w, d, h),
    decor: ({ w, h }) => [
      ...vase(-w / 2 + 28, -4, h, 0.9, COL.cream),
      ...bookStack(4, 0, h, 3, 53),
      ...candle(w / 2 - 40, 2, h, 12, COL.cream),
      ...candle(w / 2 - 31, -3, h, 8, COL.cream),
    ],
  },
  {
    id: 'tall-cabinet',
    name: 'Tall cabinet with doors',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 80, d: 40, h: 180 },
    status: 'estimate',
    note: 'Scalable. Closed storage that hides the clutter.',
    color: '#4a2f22',
    frontClearance: 45,
    resize: { w: [40, 120], d: [35, 60], h: [120, 220] },
    build: ({ w, d, h }) => {
      const n = w > 60 ? 2 : 1;
      const out: Part[] = [box(0, -1, 0, w, d - 2, h, '#2f2723'), box(0, 0, 0, w, d, 8, '#1f1a17')];
      for (let i = 0; i < n; i++) {
        const dx = -w / 2 + (w / n) * (i + 0.5);
        out.push(box(dx, d / 2 - 1, 8.5, w / n - 0.6, 2, h - 9, DW, 'wood'));
        out.push(box(dx + (i === 0 && n === 2 ? w / n / 2 - 4 : -w / n / 2 + 4), d / 2 + 0.6, h * 0.45, 1.2, 1.2, 26, COL.brass, 'brass'));
      }
      return out;
    },
    decor: ({ w, h }) => [...plant(-w / 4, 0, h, 1.2, 14, COL.potWhite), ...vase(w / 4, 0, h, 0.7, COL.terracotta)],
  },
  {
    id: 'dresser',
    name: 'Dresser, 6 drawers',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 120, d: 47, h: 80 },
    status: 'estimate',
    note: 'Scalable. Drawers need ~45 cm in front.',
    color: '#5b3a26',
    frontClearance: 45,
    resize: { w: [60, 160], h: [60, 120] },
    build: ({ w, d, h }) => {
      const out: Part[] = [...legs4(w, d, 10, 4, DW, 3, 'wood', 0.7), box(0, -1, 10, w, d - 2, h - 10, DW, 'wood')];
      const rows = Math.max(2, Math.round((h - 10) / 22));
      const cols = w > 90 ? 2 : 1;
      const rh = (h - 12) / rows;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const dx = -w / 2 + (w / cols) * (c + 0.5);
          const z = 11 + rh * r;
          out.push(box(dx, d / 2 - 1, z, w / cols - 1, 2, rh - 1, W, 'wood'), box(dx, d / 2 + 0.6, z + rh / 2, 12, 1.2, 1.2, COL.brass, 'brass'));
        }
      return out;
    },
    decor: ({ w, h }) => [
      cyl(-w / 2 + 18, 0, h, 12, 18, '#2c2c2c', 'ceramic', 0.6),
      cyl(-w / 2 + 18, 0, h + 18, 28, 18, '#f0e8da', 'shade', 0.7),
      ...frame(0, -14, h, 30, 40, '#c58a5a'),
      ...plant(w / 2 - 20, 0, h, 1, 22, COL.potWhite),
    ],
  },
  {
    id: 'wall-shelf',
    name: 'Wall shelf, walnut',
    category: 'storage',
    owned: false,
    photos: [],
    dims: { w: 100, d: 22, h: 3 },
    status: 'estimate',
    note: 'Scalable floating shelf. Set "height off floor" to where it hangs.',
    color: '#5b3a26',
    wallMounted: true,
    defaultElev: 140,
    resize: { w: [40, 180], d: [15, 30] },
    build: ({ w, d, h }) => [box(0, 0, 0, w, d, h, W, 'wood')],
    decor: ({ w, h }) => [...bookRow(-w / 2 + 4, -w / 2 + Math.min(40, w * 0.4), 5, h, 16, 22, 90, 0.95), ...plant(w / 4, 0, h, 0.8, 41, COL.potTerracotta), ...statue(w / 2 - 8, 0, h, 0.8)],
  },

  // ───────────── Desks ─────────────
  {
    id: 'desk-walnut',
    name: 'Writing desk, walnut',
    category: 'desks',
    owned: false,
    photos: [],
    dims: { w: 140, d: 65, h: 75 },
    status: 'estimate',
    note: 'Scalable. A lighter-looking desk that fits in front of the window.',
    color: '#5b3a26',
    resize: { w: [90, 200], d: [50, 80] },
    build: ({ w, d, h }) => [
      ...legs4(w, d, h - 3, 4.5, DW, 3, 'wood', 0.7),
      box(0, 0, h - 3, w, d, 3, W, 'wood'),
      box(w / 4, d / 2 - 8, h - 14, w / 3, 14, 11, W, 'wood'),
      box(w / 4, d / 2 - 0.8, h - 9, 10, 1, 1.2, COL.brass, 'brass'),
    ],
    decor: ({ w, d, h }) => [
      ...workstation(-6, -d / 2 + 26, h, 54),
      cyl(w / 2 - 16, -d / 2 + 12, h, 12, 2, COL.brass, 'brass'),
      cyl(w / 2 - 16, -d / 2 + 12, h + 2, 1.5, 38, COL.brass, 'brass'),
      cyl(w / 2 - 16, -d / 2 + 18, h + 34, 15, 12, '#2b3b2e', 'shade', 0.5, { rx: 0.5 }),
      ...plant(-w / 2 + 12, -d / 2 + 10, h, 0.7, 33, COL.potTerracotta),
    ],
  },
  {
    id: 'desk-standing',
    name: 'Standing desk, oak',
    category: 'desks',
    owned: false,
    photos: [],
    dims: { w: 160, d: 80, h: 75 },
    status: 'estimate',
    note: 'Height-adjustable: set the height from 65 (sitting) to 125 (standing).',
    color: '#b48858',
    resize: { w: [120, 180], d: [70, 80], h: [65, 125] },
    build: ({ w, d, h }) => [
      box(-w / 2 + 12, 0, 0, 7, d - 8, 3, COL.black, 'metal'),
      box(w / 2 - 12, 0, 0, 7, d - 8, 3, COL.black, 'metal'),
      box(-w / 2 + 12, 0, 3, 7, 6, h - 6, COL.black, 'metal'),
      box(w / 2 - 12, 0, 3, 7, 6, h - 6, COL.black, 'metal'),
      box(0, 0, h - 6, w - 30, 6, 3, COL.black, 'metal'),
      box(0, 0, h - 2.5, w, d, 2.5, COL.oak, 'wood'),
    ],
    decor: ({ w, d, h }) => [...workstation(0, -d / 2 + 30, h, 68), ...plant(w / 2 - 14, -d / 2 + 12, h, 0.9, 61), cyl(-w / 2 + 20, 0, h, 8, 10, '#3a3a3a', 'ceramic')],
  },

  // ───────────── Lighting ─────────────
  {
    id: 'lamp-tripod',
    name: 'Floor lamp, tripod',
    category: 'lighting',
    owned: false,
    photos: [],
    dims: { w: 55, d: 55, h: 155 },
    status: 'estimate',
    color: '#d9cfbf',
    round: true,
    light: { z: 135, color: '#ffd6a0', intensity: 1.2 },
    options: [colorOption(SWATCH.shade, '#efe6d6', 'Shade')],
    build: ({ w, h }, o) => [
      cyl(-w * 0.28, -w * 0.16, 0, 3, h - 30, W, 'wood', 0.8, { rz: -0.2, rx: 0.12 }),
      cyl(w * 0.28, -w * 0.16, 0, 3, h - 30, W, 'wood', 0.8, { rz: 0.2, rx: 0.12 }),
      cyl(0, w * 0.3, 0, 3, h - 30, W, 'wood', 0.8, { rx: -0.22 }),
      cyl(0, 0, h - 40, 42, 34, o.color, 'shade', 0.85),
    ],
  },
  {
    id: 'lamp-arc',
    name: 'Floor lamp, arc',
    category: 'lighting',
    owned: false,
    photos: [],
    dims: { w: 40, d: 40, h: 190 },
    status: 'estimate',
    note: 'The shade reaches ~100 cm in front of the base: great over a sofa or reading chair.',
    color: '#1c1c1e',
    round: true,
    light: { z: 155, color: '#ffd6a0', intensity: 1.2 },
    build: ({ h }) => {
      const out: Part[] = [cyl(0, 0, 0, 36, 4, '#2a2a2a', 'metal')];
      // arc made of short segments
      for (let i = 0; i < 14; i++) {
        const a0 = (i / 14) * Math.PI * 0.55;
        const a1 = ((i + 1) / 14) * Math.PI * 0.55;
        const R = 100;
        const y0 = R - Math.cos(a0) * R;
        const z0 = Math.sin(a0) * (h - 40) + 4;
        const y1 = R - Math.cos(a1) * R;
        const z1 = Math.sin(a1) * (h - 40) + 4;
        const len = Math.hypot(y1 - y0, z1 - z0);
        out.push(cyl(0, (y0 + y1) / 2, (z0 + z1) / 2 - len / 2, 2, len + 1, COL.black, 'metal', 1, { rx: Math.atan2(y1 - y0, z1 - z0) }));
      }
      out.push(cyl(0, 100, h - 48, 36, 18, COL.black, 'shade', 0.35));
      return out;
    },
  },
  {
    id: 'lamp-globe',
    name: 'Floor lamp, paper globe',
    category: 'lighting',
    owned: false,
    photos: [],
    dims: { w: 45, d: 45, h: 150 },
    status: 'estimate',
    color: '#f2ede2',
    round: true,
    light: { z: 120, color: '#ffd6a0', intensity: 1.2 },
    options: [colorOption(SWATCH.shade, '#f6f1e6', 'Shade')],
    build: ({ w, h }, o) => [cyl(0, 0, 0, 28, 2.5, COL.black, 'metal'), cyl(0, 0, 2.5, 2, h - w - 2.5, COL.black, 'metal'), sph(0, 0, h - w, w, w, w, o.color, 'shade')],
  },
  {
    id: 'lamp-table',
    name: 'Table lamp, ceramic',
    category: 'lighting',
    owned: false,
    photos: [],
    dims: { w: 30, d: 30, h: 45 },
    status: 'estimate',
    note: 'Sits on whatever you drop it on (sideboard, bedside table, shelf).',
    color: '#c58a5a',
    round: true,
    onSurface: true,
    light: { z: 35, color: '#ffd6a0', intensity: 0.8 },
    options: [colorOption(SWATCH.pot, '#b8694a', 'Base'), { ...colorOption(SWATCH.shade, '#efe6d6', 'Shade'), id: 'shade' }],
    build: ({ w, h }, o) => [sph(0, 0, 0, w * 0.55, w * 0.55, h * 0.5, o.color, 'ceramic'), cyl(0, 0, h * 0.45, 2, h * 0.12, COL.brass, 'brass'), cyl(0, 0, h * 0.55, w, h * 0.45, o.shade, 'shade', 0.65)],
  },

  // ───────────── Plants ─────────────
  {
    id: 'plant-monstera',
    name: 'Monstera, large',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 75, d: 75, h: 120 },
    status: 'estimate',
    note: 'You have one of these already (in the living room photo).',
    color: '#4f6b3a',
    round: true,
    options: [colorOption(SWATCH.pot, COL.potWhite, 'Pot')],
    build: ({ w, h }, o) => [cyl(0, 0, 0, 34, 32, o.color, 'ceramic', 1.1), ...foliage(0, 0, 32, w, h - 32, 7, 16, true)],
  },
  {
    id: 'plant-fig',
    name: 'Fiddle-leaf fig, tall',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 55, d: 55, h: 175 },
    status: 'estimate',
    color: '#3b5530',
    round: true,
    options: [colorOption(SWATCH.pot, COL.potTerracotta, 'Pot')],
    build: ({ w, h }, o) => [cyl(0, 0, 0, 32, 34, o.color, 'ceramic', 1.12), cyl(0, 0, 33, 3, h * 0.45, '#6a4b33', 'wood'), ...foliage(0, 0, h * 0.42, w, h * 0.55, 19, 22)],
  },
  {
    id: 'plant-olive',
    name: 'Olive tree',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 60, d: 60, h: 150 },
    status: 'estimate',
    color: '#7d8a50',
    round: true,
    options: [colorOption(SWATCH.pot, '#3a3a3a', 'Pot')],
    build: ({ w, h }, o) => [
      cyl(0, 0, 0, 36, 32, o.color, 'ceramic', 1.05),
      cyl(0, 0, 31, 4, h * 0.4, '#8a7a62', 'wood', 0.7, { rz: 0.1 }),
      ...foliage(0, 0, h * 0.5, w, h * 0.45, 23, 24).map((p) => ({ ...p, color: ['#8c9a6a', '#7d8a50', '#a3ab7f'][Math.floor(p.x * 7 + 100) % 3], w: p.w * 0.7, d: p.d * 0.7, h: p.h * 0.6 })),
    ],
  },
  {
    id: 'plant-snake',
    name: 'Snake plant',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 30, d: 30, h: 75 },
    status: 'estimate',
    color: '#3b5530',
    round: true,
    options: [colorOption(SWATCH.pot, '#d9cbb3', 'Pot')],
    build: ({ h }, o) => {
      const out: Part[] = [cyl(0, 0, 0, 24, 24, o.color, 'ceramic', 1.05)];
      const r = rand(5);
      for (let i = 0; i < 9; i++) {
        const a = r() * Math.PI * 2;
        out.push(box(Math.cos(a) * 5, Math.sin(a) * 5, 22, 5, 1.2, (h - 24) * (0.6 + r() * 0.4), i % 2 ? '#3b5530' : '#5d7a3e', 'leaf', { ry: a, rx: (r() - 0.5) * 0.25, rz: (r() - 0.5) * 0.25 }));
      }
      return out;
    },
  },
  {
    id: 'plant-small',
    name: 'Small plant in pot',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 20, d: 20, h: 28 },
    status: 'estimate',
    color: '#6f8a48',
    round: true,
    onSurface: true,
    options: [colorOption(SWATCH.pot, COL.potTerracotta, 'Pot')],
    build: (_d, o) => plant(0, 0, 0, 1, 77, o.color),
  },
  {
    id: 'plant-hanging',
    name: 'Hanging plant (pothos)',
    category: 'plants',
    owned: false,
    photos: [],
    dims: { w: 35, d: 35, h: 60 },
    status: 'estimate',
    note: 'Hangs from the ceiling or curtain rail. Set "height off floor" to where it hangs.',
    color: '#6f8a48',
    round: true,
    wallMounted: true,
    defaultElev: 150,
    build: ({ h }) => {
      const out: Part[] = [cyl(0, 0, h - 18, 20, 14, COL.potWhite, 'ceramic', 1.2), cyl(0, 0, h - 4, 0.5, 60, '#c9b48a', 'paint')];
      const r = rand(12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        for (let k = 0; k < 6; k++) out.push(sph(Math.cos(a) * (9 + k * 0.6), Math.sin(a) * (9 + k * 0.6), h - 16 - k * 7 * (0.6 + r() * 0.6), 6, 6, 5, k % 2 ? COL.leafLight : COL.leaf, 'leaf'));
      }
      return out;
    },
  },

  // ───────────── Decor & mirrors ─────────────
  {
    id: 'mirror-standing',
    name: 'Standing mirror',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 55, d: 25, h: 170 },
    status: 'estimate',
    note: 'Leans against the wall; makes the room feel bigger, especially opposite a window.',
    color: '#c9d3d8',
    build: ({ w, d, h }) => [
      box(0, -d / 2 + 12, 0, w, 3, h, W, 'wood', { rx: -0.12 }),
      box(0, -d / 2 + 13.8, 4, w - 6, 0.6, h - 8, '#d5dde1', 'mirror', { rx: -0.12 }),
    ],
  },
  {
    id: 'mirror-round',
    name: 'Round wall mirror',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 70, d: 3, h: 70 },
    status: 'estimate',
    note: 'Wall-mounted. Hangs nicely above a sideboard or dresser.',
    color: '#c9d3d8',
    wallMounted: true,
    defaultElev: 120,
    resize: { w: [40, 100] },
    build: ({ w, d }) => [disc(0, 0, 0, w, d, COL.brass, 'brass'), disc(0, d / 2 + 0.2, 1.5, w - 3, 0.5, '#d5dde1', 'mirror')],
  },
  {
    id: 'wall-art',
    name: 'Framed print',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 70, d: 3, h: 90 },
    status: 'estimate',
    wallMounted: true,
    defaultElev: 110,
    color: '#c58a5a',
    resize: { w: [30, 120], h: [40, 120] },
    build: ({ w, d, h }) => [
      box(0, 0, 0, w, d, h, COL.black, 'paint'),
      box(0, d / 2, 4, w - 8, 0.3, h - 8, '#f1ebe0', 'paint'),
      sph(-w * 0.1, d / 2 + 0.2, h * 0.3, w * 0.45, 0.3, h * 0.35, COL.terracotta, 'paint'),
      sph(w * 0.12, d / 2 + 0.3, h * 0.45, w * 0.3, 0.3, h * 0.3, COL.sage, 'paint'),
      box(0, d / 2 + 0.4, h * 0.22, w * 0.6, 0.3, 1.2, '#2b2b2b', 'paint'),
    ],
  },
  {
    id: 'gallery-wall',
    name: 'Gallery wall',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 160, d: 3, h: 110 },
    status: 'estimate',
    note: 'A loose cluster of small frames in mixed sizes. Works above the sofa, a sideboard or along the hall. Resize it or pick another arrangement to reshuffle.',
    color: '#1c1c1e',
    wallMounted: true,
    defaultElev: 105,
    resize: { w: [60, 280], h: [45, 170] },
    options: [
      {
        id: 'seed',
        label: 'Arrangement',
        default: '1',
        choices: [
          { value: '1', label: 'A' },
          { value: '2', label: 'B' },
          { value: '3', label: 'C' },
          { value: '4', label: 'D' },
          { value: '5', label: 'E' },
          { value: '6', label: 'F' },
        ],
      },
      colorOption(
        [
          { value: '#1c1c1e', label: 'Black' },
          { value: '#5b3a26', label: 'Walnut' },
          { value: '#b48858', label: 'Oak' },
          { value: '#efebe4', label: 'White' },
          { value: '#b8913f', label: 'Brass' },
        ],
        '#1c1c1e',
        'Frames',
      ),
      {
        id: 'mix',
        label: 'Frame colours',
        default: 'same',
        choices: [
          { value: 'same', label: 'All the same' },
          { value: 'mixed', label: 'Mixed' },
        ],
      },
    ],
    build: ({ w, d, h }, o) => galleryWall(w, d, h, o),
  },
  {
    id: 'statues',
    name: 'Statues & vase set',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 40, d: 18, h: 45 },
    status: 'estimate',
    onSurface: true,
    color: '#e9e4da',
    build: () => [...statue(-12, 0, 0, 1.2), ...vase(8, 0, 0, 0.7, COL.terracotta), ...statue(16, 4, 0, 0.7, '#9a7a44')],
  },
  {
    id: 'books',
    name: 'Stack of books',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 28, d: 22, h: 15 },
    status: 'estimate',
    onSurface: true,
    color: '#7b2f2a',
    build: () => [...bookStack(0, 0, 0, 5, 3, 26, 20), ...candle(0, 0, 13, 8, '#f3eee3')],
  },
  {
    id: 'roomba',
    name: 'Roomba in its dock',
    category: 'decor',
    owned: false,
    product: 'iRobot Roomba with a self-emptying docking station',
    photos: [],
    dims: { w: 34, d: 54, h: 34 },
    status: 'estimate',
    note: 'Back against the wall. Keep the floor in front free so the robot can drive out and back in. Sizes differ per model: measure yours.',
    color: '#3a3b3e',
    build: ({ w, d, h }) => {
      const dia = Math.min(w, d * 0.63);
      const ry = d / 2 - dia / 2; // robot, nose to the station
      const td = d - dia - 1; // depth of the station
      const ty = -d / 2 + td / 2;
      const K = '#232427';
      const rh = 8;
      return [
        // station: ramp, tower, ribbed front, lid and status light
        box(0, -d / 2 + (td + dia * 0.55) / 2, 0, w * 0.86, td + dia * 0.55, 1.2, K),
        box(0, ty, 1, w * 0.9, td, h - 3, K),
        box(0, ty, h - 2.6, w * 0.92, td + 0.4, 2.6, '#35363a'),
        ...Array.from({ length: 13 }, (_, i) => box((i - 6) * w * 0.066, ty + td / 2 + 0.2, 12, w * 0.034, 0.6, h - 16, '#3c3d42')),
        box(0, ty + td / 2 + 0.3, 10, 5, 0.5, 0.7, '#dfe9f2', 'lamp'),
        // robot
        cyl(0, ry, 1.4, dia - 1, rh - 2, '#1a1b1d'),
        cyl(0, ry, 2.2, dia, rh - 4, '#2b2c30'),
        cyl(0, ry, 1.4 + rh - 2, dia - 1.6, 0.8, '#3f4145', 'metal'),
        cyl(0, ry, 2.2 + rh - 2, dia * 0.62, 0.35, '#26272a', 'metal'),
        cyl(0, ry, 2.5 + rh - 2, 5.4, 0.4, '#b9bcc0', 'metal'),
        cyl(0, ry, 2.8 + rh - 2, 3.6, 0.35, '#e9edf0', 'lamp'),
      ];
    },
  },
  {
    id: 'basket',
    name: 'Woven basket (throws)',
    category: 'decor',
    owned: false,
    photos: [],
    dims: { w: 40, d: 40, h: 45 },
    status: 'estimate',
    color: '#c9a66b',
    round: true,
    build: ({ w, h }) => [cyl(0, 0, 0, w, h, '#c9a66b', 'fabric', 1.08), ...throwBlanket(0, 0, h - 8, w * 0.7, w * 0.6, COL.sage, 0.4), box(4, -4, h - 3, w * 0.6, w * 0.5, 6, COL.cream, 'fabric', { rz: -0.3 })],
  },

  // ───────────── Textiles ─────────────
  {
    id: 'rug-wool',
    name: 'Wool rug, terracotta',
    category: 'textiles',
    owned: false,
    photos: [],
    dims: { w: 200, d: 140, h: 1.5 },
    status: 'estimate',
    note: 'Scalable. E.g. under a dining table (≥ table + 60 cm each side) or beside the bed.',
    color: '#b5654a',
    rug: true,
    resize: { w: [60, 320], d: [60, 250] },
    options: [colorOption(SWATCH.rug)],
    build: ({ w, d, h }, o) => [box(0, 0, 0, w, d, h, o.color, 'fabric'), box(0, 0, h, w - 16, d - 16, 0.3, shade(o.color, 0.12), 'fabric'), box(0, 0, h + 0.3, w - 30, d - 30, 0.3, o.color, 'fabric')],
  },
  {
    id: 'rug-round',
    name: 'Round jute rug',
    category: 'textiles',
    owned: false,
    photos: [],
    dims: { w: 150, d: 150, h: 1.5 },
    status: 'estimate',
    color: '#c9a66b',
    rug: true,
    round: true,
    resize: { w: [90, 220] },
    options: [colorOption(SWATCH.rug, '#c4a26a')],
    build: ({ w, h }, o) => [cyl(0, 0, 0, w, h, o.color, 'fabric'), cyl(0, 0, h, w * 0.7, 0.3, shade(o.color, -0.08), 'fabric'), cyl(0, 0, h + 0.3, w * 0.4, 0.3, o.color, 'fabric')],
  },

  // ───────────── Room dividers ─────────────
  {
    id: 'divider-shoji',
    name: 'Room divider, shoji',
    category: 'dividers',
    owned: false,
    photos: [],
    dims: { w: 170, d: 28, h: 179 },
    status: 'estimate',
    note: '4 hinged panels: wooden lattice with rice paper that lets light through. Scalable: make it shallower for a flatter fold.',
    color: '#4a2219',
    resize: { w: [80, 240], d: [4, 45], h: [150, 200] },
    options: [colorOption(SWATCH.frame, '#4a2219', 'Frame')],
    build: ({ w, d, h }, o) =>
      foldingScreen(w, d, 4, (m, pw) => {
        const f = o.color;
        const z0 = 1.5;
        const H = h - z0;
        m(-pw / 2 + 1.6, z0, 3, H, f);
        m(pw / 2 - 1.6, z0, 3, H, f);
        m(0, z0, pw - 6, 3.5, f);
        m(0, h - 3.5, pw - 6, 3.5, f);
        m(0, z0 + 3.5, pw - 6.4, H - 7, '#f7f3ea', 'sheer', 0.3);
        for (let k = 1; k < 4; k++) m(-pw / 2 + 3 + ((pw - 6) * k) / 4, z0 + 3.5, 1.2, H - 7, f, 'wood', 1.4, 0.9);
        const rows = Math.round((H - 7) / 13);
        for (let k = 1; k < rows; k++) m(0, z0 + 3.5 + ((H - 7) * k) / rows - 0.6, pw - 6.4, 1.2, f, 'wood', 1.2, 0.95);
      }),
  },
  {
    id: 'divider-bamboo',
    name: 'Room divider, bamboo',
    category: 'dividers',
    owned: false,
    photos: [],
    dims: { w: 170, d: 28, h: 180 },
    status: 'estimate',
    note: '4 hinged panels of woven bamboo slats with a middle rail and small feet. Scalable: make it shallower for a flatter fold.',
    color: '#c9a36a',
    resize: { w: [80, 240], d: [4, 45], h: [150, 200] },
    options: [colorOption(SWATCH.frame, '#c9a36a', 'Frame')],
    build: ({ w, d, h }, o) =>
      foldingScreen(w, d, 4, (m, pw, i) => {
        const f = o.color;
        const z0 = 4;
        const H = h - z0;
        m(-pw / 2 + 1.6, z0, 3.2, H, f, 'wood', 3);
        m(pw / 2 - 1.6, z0, 3.2, H, f, 'wood', 3);
        m(0, z0, pw - 6.4, 3, f, 'wood', 3);
        m(0, h - 3, pw - 6.4, 3, f, 'wood', 3);
        m(0, z0 + H / 2 - 1.5, pw - 6.4, 3, f, 'wood', 3);
        // woven slats in two tones (back board + horizontal strips)
        m(0, z0 + 3, pw - 6.4, H - 6, shade(f, -0.18), 'wood', 0.8);
        const n = Math.round((H - 6) / 4.5);
        for (let k = 0; k < n; k++) m(0, z0 + 3.4 + ((H - 6.8) * k) / n, pw - 6.6, 2.6, shade(f, k % 2 ? 0.08 : -0.04), 'wood', 0.6, 0.7);
        // little T-feet under the outer panels
        if (i === 0 || i === 3) for (const u of [-pw / 2 + 5, pw / 2 - 5]) m(u, 0, 3, z0, f, 'wood', 22);
      }),
  },
];
