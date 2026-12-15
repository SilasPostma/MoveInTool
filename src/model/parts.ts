import type { MaterialKind, Part } from './types';

// Building blocks for furniture models, in an item's local frame (cm):
// x across the width, y from back (-) to front (+), z up from the item's base.

type Rot = { rx?: number; ry?: number; rz?: number };

export const box = (x: number, y: number, z: number, w: number, d: number, h: number, color: string, mat: MaterialKind = 'paint', rot: Rot = {}): Part => ({
  shape: 'box', x, y, z, w, d, h, color, mat, ...rot,
});
export const cyl = (x: number, y: number, z: number, dia: number, h: number, color: string, mat: MaterialKind = 'paint', r2 = 1, rot: Rot = {}): Part => ({
  shape: 'cyl', x, y, z, w: dia, d: dia, h, color, mat, r2, ...rot,
});
export const sph = (x: number, y: number, z: number, w: number, d: number, h: number, color: string, mat: MaterialKind = 'paint', rot: Rot = {}): Part => ({
  shape: 'sphere', x, y, z, w, d, h, color, mat, ...rot,
});
export const disc = (x: number, y: number, z: number, dia: number, thick: number, color: string, mat: MaterialKind = 'paint', rot: Rot = {}): Part => ({
  shape: 'disc', x, y, z, w: dia, d: thick, h: dia, color, mat, ...rot,
});

/** Deterministic pseudo-random numbers, so styling looks the same every time. */
export function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ── palette: warm, cozy, matching the existing pieces ───────────────────
export const COL = {
  walnut: '#5b3a26',
  darkWalnut: '#3f281c',
  oak: '#b48858',
  lightOak: '#d6b88c',
  black: '#1c1c1e',
  charcoal: '#33363b',
  anthracite: '#2c2c2e',
  cream: '#ece4d4',
  linen: '#d9cfbf',
  sage: '#8a9a7b',
  terracotta: '#b5654a',
  mustard: '#c89b3c',
  rust: '#9c4a2f',
  dustyPink: '#d6a59a',
  navy: '#2c3e5c',
  brass: '#b8913f',
  white: '#f3f3f0',
  potWhite: '#efebe4',
  potTerracotta: '#b8694a',
  leaf: '#4f6b3a',
  leafLight: '#6f8a48',
  leafDark: '#3b5530',
};

const BOOK_COLORS = ['#7b2f2a', '#2f4a5e', '#c9b48a', '#3d5a3f', '#d8cfc0', '#8a5a2b', '#5a4a6e', '#b08a3c', '#2b2b2b', '#a8503a', '#6e7f86', '#e3dccd'];

/** A row of books between x1 and x2 standing on z, backs against y (spines facing front). */
export function bookRow(x1: number, x2: number, y: number, z: number, depth: number, maxH: number, seed: number, fill = 0.8): Part[] {
  const r = rand(seed);
  const out: Part[] = [];
  let x = x1;
  const end = x1 + (x2 - x1) * fill;
  while (x < end - 2) {
    const t = 1.8 + r() * 2.8;
    const h = Math.min(maxH, maxH * (0.7 + r() * 0.3));
    const d = Math.min(depth, depth * (0.75 + r() * 0.25));
    out.push(box(x + t / 2, y - depth / 2 + d / 2, z, t - 0.15, d, h, BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], 'paint'));
    x += t;
  }
  // a leaning book at the end
  if (x2 - x > 6 && r() > 0.3) {
    const h = maxH * 0.85;
    out.push(box(x + h * 0.18 + 1, y - depth / 2 + depth * 0.4, z, 2.5, depth * 0.8, h, BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], 'paint', { ry: -0.35 }));
  }
  return out;
}

/** A small horizontal stack of books. */
export function bookStack(x: number, y: number, z: number, n: number, seed: number, w = 22, d = 16): Part[] {
  const r = rand(seed);
  const out: Part[] = [];
  let zz = z;
  for (let i = 0; i < n; i++) {
    const t = 2 + r() * 1.8;
    out.push(box(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, zz, w * (0.85 + r() * 0.15), d * (0.85 + r() * 0.15), t, BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], 'paint', { rz: (r() - 0.5) * 0.2 }));
    zz += t;
  }
  return out;
}

/** A potted plant; s = overall scale (1 ≈ 30 cm tall). */
export function plant(x: number, y: number, z: number, s = 1, seed = 1, pot = COL.potWhite): Part[] {
  const r = rand(seed);
  const pd = 13 * s;
  const ph = 12 * s;
  const out: Part[] = [cyl(x, y, z, pd, ph, pot, 'ceramic', 1.18), cyl(x, y, z + ph - 2, pd * 1.04, 1, '#3a2a1e', 'paint')];
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r();
    const rr = 4 * s + r() * 4 * s;
    const lw = (8 + r() * 6) * s;
    out.push(sph(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + ph + r() * 8 * s, lw, lw * 0.9, lw * 0.75, [COL.leaf, COL.leafLight, COL.leafDark][i % 3], 'leaf'));
  }
  return out;
}

/** Abstract little statue (bust/figure), ceramic or bronze. */
export function statue(x: number, y: number, z: number, s = 1, color = '#e9e4da'): Part[] {
  const mat = color === '#e9e4da' ? 'ceramic' : 'brass';
  return [
    box(x, y, z, 9 * s, 9 * s, 2.5 * s, COL.darkWalnut, 'wood'),
    cyl(x, y, z + 2.5 * s, 7 * s, 11 * s, color, mat, 0.55),
    sph(x, y, z + 12 * s, 6.5 * s, 7 * s, 8.5 * s, color, mat),
  ];
}

/** A vase with a few dried branches. */
export function vase(x: number, y: number, z: number, s = 1, color = COL.terracotta): Part[] {
  const out: Part[] = [cyl(x, y, z, 12 * s, 22 * s, color, 'ceramic', 0.55)];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    out.push(cyl(x + Math.cos(a) * 2, y + Math.sin(a) * 2, z + 20 * s, 0.6, 35 * s, '#7a5a3a', 'wood', 1, { rx: Math.sin(a) * 0.25, rz: Math.cos(a) * 0.3 }));
    out.push(sph(x + Math.cos(a) * 7 * s, y + Math.sin(a) * 6 * s, z + 44 * s + i * 2, 6 * s, 4 * s, 6 * s, '#c9b48a', 'leaf'));
  }
  return out;
}

export function candle(x: number, y: number, z: number, h: number, color: string): Part[] {
  return [cyl(x, y, z, 6, h, color, 'paint'), cyl(x, y, z + h, 0.8, 1.6, '#ffcf7a', 'lamp')];
}

/** A small framed picture leaning against the wall behind. */
export function frame(x: number, y: number, z: number, w: number, h: number, art: string): Part[] {
  return [box(x, y, z, w, 2, h, COL.black, 'paint', { rx: -0.12 }), box(x, y + 1.1, z + h * 0.1, w * 0.8, 0.3, h * 0.8, art, 'paint', { rx: -0.12 })];
}

/** Monitor + keyboard + mouse for a desk top at height z. */
export function workstation(x: number, y: number, z: number, wide = 60): Part[] {
  return [
    box(x, y - 8, z, 22, 16, 1.2, '#2a2a2a', 'metal'),
    box(x, y - 10, z + 1, 4, 3, 14, '#2a2a2a', 'metal'),
    box(x, y - 9, z + 9, wide, 3, wide * 0.42, '#141414', 'metal'),
    box(x, y - 7.4, z + 10, wide - 1.4, 0.2, wide * 0.42 - 2, '#0a0a0c', 'screen'),
    box(x, y + 14, z, 36, 13, 2, '#e9e9e6', 'paint'),
    box(x + 30, y + 14, z, 30, 24, 0.3, '#202022', 'fabric'),
    sph(x + 30, y + 14, z + 0.3, 6, 10, 3.4, '#efefec', 'paint'),
  ];
}

/** Folded throw blanket. */
export function throwBlanket(x: number, y: number, z: number, w: number, d: number, color: string, rz = 0): Part[] {
  return [box(x, y, z, w, d, 4, color, 'fabric', { rz }), box(x + 1, y + 1, z + 4, w - 2, d - 3, 3, color, 'fabric', { rz })];
}

/** A cushion leaning back against something, as on a sofa or bed. */
export function cushion(x: number, y: number, z: number, s: number, color: string, tilt = -0.35, rz = 0): Part {
  return box(x, y, z, s, 12, s, color, 'fabric', { rx: tilt, rz });
}

/** Lighten (f > 0) or darken (f < 0) a hex colour. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(Math.min(255, Math.max(0, f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

type Swatch = { value: string; label: string };
export const SWATCH = {
  rug: [
    { value: '#b8674b', label: 'Terracotta' },
    { value: '#c4a26a', label: 'Jute' },
    { value: '#e9e1cf', label: 'Cream' },
    { value: '#8a9a7b', label: 'Sage' },
    { value: '#c89b3c', label: 'Mustard' },
    { value: '#d6a59a', label: 'Dusty pink' },
    { value: '#2c3e5c', label: 'Navy' },
    { value: '#4a4b50', label: 'Charcoal' },
  ],
  fabric: [
    { value: '#b5654a', label: 'Terracotta' },
    { value: '#8a9a7b', label: 'Sage' },
    { value: '#c89b3c', label: 'Mustard' },
    { value: '#d9cfbf', label: 'Linen' },
    { value: '#ece4d4', label: 'Cream' },
    { value: '#d6a59a', label: 'Dusty pink' },
    { value: '#2c3e5c', label: 'Navy' },
    { value: '#33363b', label: 'Charcoal' },
  ],
  pot: [
    { value: '#efebe4', label: 'White' },
    { value: '#b8694a', label: 'Terracotta' },
    { value: '#d9cbb3', label: 'Sand' },
    { value: '#8a9a7b', label: 'Sage' },
    { value: '#3a3a3a', label: 'Black' },
  ],
  shade: [
    { value: '#efe6d6', label: 'Linen' },
    { value: '#f6f1e6', label: 'White' },
    { value: '#c89b3c', label: 'Mustard' },
    { value: '#8a9a7b', label: 'Sage' },
    { value: '#2a2a2a', label: 'Black' },
  ],
  frame: [
    { value: '#4a2219', label: 'Cherry' },
    { value: '#c9a36a', label: 'Bamboo' },
    { value: '#5b3a26', label: 'Walnut' },
    { value: '#1c1c1e', label: 'Black' },
    { value: '#efebe4', label: 'White' },
  ],
} satisfies Record<string, Swatch[]>;

/** Back panel on or off for open shelving: off lets you see straight through the shelves. */
export const backOption = (def: 'yes' | 'none') => ({
  id: 'back',
  label: 'Back panel',
  default: def,
  choices: [
    { value: 'yes', label: 'With back' },
    { value: 'none', label: 'See-through' },
  ],
});

/** A colour option for catalog pieces; the build reads it as o.color. */
export const colorOption = (choices: Swatch[], def = choices[0].value, label = 'Colour') => ({ id: 'color', label, default: def, choices, swatch: true });
