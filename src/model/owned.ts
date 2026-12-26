import { backOption, box, bookRow, bookStack, candle, COL, cushion, cyl, plant, statue, throwBlanket, workstation } from './parts';
import type { Dims, FurnitureDef, Part } from './types';

/** An open BESTÅ shelf compartment: bottom, top and sides, and a back panel only when asked for. */
export function openBox(x: number, w: number, d: number, z: number, h: number, color: string, back = false, t = 1.8): Part[] {
  const out = [
    box(x, 0, z, w, d, t, color),
    box(x, 0, z + h - t, w, d, t, color),
    box(x - w / 2 + t / 2, 0, z + t, t, d, h - 2 * t, color),
    box(x + w / 2 - t / 2, 0, z + t, t, d, h - 2 * t, color),
  ];
  if (back) out.push(box(x, -d / 2 + 0.5, z + t, w - 2 * t, 1, h - 2 * t, color));
  return out;
}

/** A closed carcass with a ribbed wooden front panel. */
export function ribbedCabinet(x: number, w: number, d: number, z: number, h: number, carcass: string, front: string): Part[] {
  return [box(x, -1, z, w, d - 2, h, carcass), box(x, d / 2 - 1, z + 0.3, w - 0.6, 2, h - 0.6, front, 'ribbed')];
}

const C = {
  sofa: '#33363b',
  sofaCushion: '#3a3d43',
  besta: '#2c2c2e',
  walnut: '#5b3a26',
  paxWood: '#4a2f22',
  bed: '#5f646b',
  benchFabric: '#bdb6aa',
  coffeeWood: '#5a2d18',
  deskGrey: '#7d7f82',
  curtain: '#8f9499',
};

const sideSign = (o: Record<string, string>) => (o.footstool === 'right' ? -1 : o.footstool === 'left' ? 1 : 0);

/** The KIVIK footstool that can sit in front of either seat (90 × 70 × 45). */
function footstoolRect(d: Dims, s: number) {
  const cx = s * (d.w / 2 - 45);
  return { x1: cx - 45, y1: d.d / 2, x2: cx + 45, y2: d.d / 2 + 70 };
}

/** Width of the mirror door on the narrow part of the PAX wardrobe. */
export const PAX_MIRROR = 25;

const paxFrame = (x: number, w: number, d: number, h: number) => box(x, -1, 0, w, d - 2, h, '#3a3330');
const paxDoor = (x: number, w: number, d: number, h: number, mirror = false) =>
  box(x, d / 2 - 1, 3, w - 0.4, 2, h - 3.5, mirror ? '#c9d3d8' : C.paxWood, mirror ? 'mirror' : 'wood');
const paxHandle = (x: number, d: number, h: number) => box(x, d / 2 + 0.6, h * 0.42, 1.2, 1.2, 30, '#18181a', 'metal');

/** The wide PAX part: two doors that open from the middle, so the handles sit on either side of it. */
const paxWide = (x: number, w: number, d: number, h: number): Part[] => [
  paxFrame(x, w, d, h),
  paxDoor(x - w / 4, w / 2, d, h),
  paxDoor(x + w / 4, w / 2, d, h),
  paxHandle(x - 3, d, h),
  paxHandle(x + 3, d, h),
];

/** The narrow PAX part: one door, with the handle next to the mirror on the right. */
const paxNarrow = (x: number, w: number, d: number, h: number): Part[] => {
  const seam = x + w / 2 - PAX_MIRROR;
  return [
    paxFrame(x, w, d, h),
    paxDoor(x - PAX_MIRROR / 2, w - PAX_MIRROR, d, h),
    paxDoor(seam + PAX_MIRROR / 2, PAX_MIRROR, d, h, true),
    paxHandle(seam - 3, d, h),
  ];
};

const paxBox = (x: number, h: number) => box(x, -4, h, 45, 35, 22, '#cdb894', 'paint');
const paxBlanket = (x: number, h: number) => box(x, 0, h, 40, 30, 14, '#7a8a6a', 'fabric', { rz: 0.1 });

/** Where one door ends and the next begins, in local x (drawn as short lines in the plan). */
export function doorSeams(id: string, w: number): number[] {
  const dw = (w - PAX_MIRROR) / 3;
  if (id === 'wardrobe') return [1, 2, 3].map((i) => -w / 2 + dw * i);
  if (id === 'wardrobe-wide') return [0];
  if (id === 'wardrobe-narrow') return [w / 2 - PAX_MIRROR];
  return [];
}

export const OWNED: FurnitureDef[] = [
  // ───────────── Living room ─────────────
  {
    id: 'sofa',
    name: 'Sofa, 2-seat',
    category: 'seating',
    owned: true,
    product: 'IKEA KIVIK 2-seat + footstool',
    photos: ['IKEACouch.png', 'CouchDimensions.png'],
    dims: { w: 190, d: 95, h: 83 },
    status: 'confirmed',
    note: 'Seat height 45, seat depth 60, armrests 24 wide. The footstool (≈90 × 70) can go in front of either seat, or be left out.',
    color: '#5a6170',
    options: [
      {
        id: 'footstool',
        label: 'Footstool',
        default: 'right',
        choices: [
          { value: 'left', label: 'Left seat' },
          { value: 'right', label: 'Right seat' },
          { value: 'none', label: 'None' },
        ],
      },
    ],
    extraFootprint: (d, o) => (sideSign(o) ? [footstoolRect(d, sideSign(o))] : []),
    build: ({ w, d, h }, o) => {
      const arm = 24;
      const inner = w - 2 * arm;
      const parts = [
        box(-w / 2 + arm / 2, 0, 0, arm, d, h * 0.78, C.sofa, 'fabric'),
        box(w / 2 - arm / 2, 0, 0, arm, d, h * 0.78, C.sofa, 'fabric'),
        box(0, 0, 3, inner, d, 30, C.sofa, 'fabric'),
        box(-inner / 4, 10, 33, inner / 2 - 1, d - 22, 12, C.sofaCushion, 'fabric'),
        box(inner / 4, 10, 33, inner / 2 - 1, d - 22, 12, C.sofaCushion, 'fabric'),
        box(0, -d / 2 + 9, 3, inner, 18, h - 13, C.sofa, 'fabric'),
        box(-inner / 4, -d / 2 + 24, 42, inner / 2 - 2, 16, h - 44, C.sofaCushion, 'fabric'),
        box(inner / 4, -d / 2 + 24, 42, inner / 2 - 2, 16, h - 44, C.sofaCushion, 'fabric'),
      ];
      const s = sideSign(o);
      if (s) {
        const r = footstoolRect({ w, d, h }, s);
        const cx = (r.x1 + r.x2) / 2;
        const cy = (r.y1 + r.y2) / 2;
        parts.push(box(cx, cy, 3, 90, 70, 30, C.sofa, 'fabric'), box(cx, cy, 33, 88, 68, 12, C.sofaCushion, 'fabric'));
      }
      return parts;
    },
    decor: ({ w, d }, o) => {
      const arm = 24;
      const inner = w - 2 * arm;
      const parts: Part[] = [
        cushion(-inner / 2 + 22, -d / 2 + 36, 44, 42, COL.cream, -0.4, 0.12),
        cushion(-inner / 2 + 48, -d / 2 + 38, 44, 40, COL.mustard, -0.45, -0.08),
        cushion(inner / 2 - 26, -d / 2 + 36, 44, 42, COL.linen, -0.4, -0.1),
        // throw over the arm
        box(w / 2 - arm / 2, 4, 64, arm + 4, 46, 3, '#d8cdbb', 'fabric'),
        box(w / 2 + 1, 4, 30, 3, 46, 36, '#d8cdbb', 'fabric'),
      ];
      const s = sideSign(o);
      if (s) {
        const r = footstoolRect({ w, d, h: 0 }, s);
        parts.push(...throwBlanket((r.x1 + r.x2) / 2 + 8, (r.y1 + r.y2) / 2, 45, 50, 40, '#e6dccb', 0.3));
      }
      return parts;
    },
  },
  {
    id: 'rug',
    name: 'Living room rug',
    category: 'textiles',
    owned: true,
    photos: [],
    dims: { w: 245, d: 155, h: 2 },
    status: 'confirmed',
    color: '#e8e1d3',
    rug: true,
    resize: { w: [100, 400], d: [80, 300] },
    options: [
      {
        id: 'pattern',
        label: 'Pattern',
        default: 'berber',
        choices: [
          { value: 'berber', label: 'Berber diamond' },
          { value: 'persian', label: 'Persian' },
        ],
      },
    ],
    build: ({ w, d, h }, o) => [o.pattern === 'persian' ? box(0, 0, 0, w, d, h, '#b98f7c', 'persian') : box(0, 0, 0, w, d, h, '#efe8da', 'rug')],
  },
  {
    id: 'coffeetable',
    name: 'Coffee table, glass blocks',
    category: 'tables',
    owned: true,
    product: 'Handmade: wood frame with glass blocks',
    photos: [],
    dims: { w: 62, d: 41, h: 46 },
    status: 'confirmed',
    color: '#8a5a3c',
    build: ({ w, d, h }) => {
      const p = 5;
      const t = 4;
      return [
        box(-w / 2 + p / 2, -d / 2 + p / 2, 0, p, p, h, C.coffeeWood, 'wood'),
        box(w / 2 - p / 2, -d / 2 + p / 2, 0, p, p, h, C.coffeeWood, 'wood'),
        box(-w / 2 + p / 2, d / 2 - p / 2, 0, p, p, h, C.coffeeWood, 'wood'),
        box(w / 2 - p / 2, d / 2 - p / 2, 0, p, p, h, C.coffeeWood, 'wood'),
        box(0, -d / 2 + 2, h - t, w, 4, t, C.coffeeWood, 'wood'),
        box(0, d / 2 - 2, h - t, w, 4, t, C.coffeeWood, 'wood'),
        box(-w / 2 + 2, 0, h - t, 4, d, t, C.coffeeWood, 'wood'),
        box(w / 2 - 2, 0, h - t, 4, d, t, C.coffeeWood, 'wood'),
        box(0, 0, h - 9, w - 8, d - 8, 8, '#cfe6e4', 'glassblock'),
        box(-w / 2 + p / 2, 0, 0, 8, d - 2 * p, h - 9, '#cfe6e4', 'glassblock'),
        box(w / 2 - p / 2, 0, 0, 8, d - 2 * p, h - 9, '#cfe6e4', 'glassblock'),
      ];
    },
    decor: ({ w, h }) => [
      ...candle(w / 2 - 14, -6, h, 9, '#f0d98a'),
      ...candle(w / 2 - 24, -10, h, 6, '#e8b8a8'),
      cyl(-w / 4, 2, h, 15, 3.5, '#d9c8a6', 'ceramic', 1.3),
      cyl(-w / 4 + 10, 6, h, 9, 3, '#202020', 'ceramic', 1.2),
    ],
  },
  {
    id: 'floorlamp',
    name: 'Floor lamp, tube',
    category: 'lighting',
    owned: true,
    photos: [],
    dims: { w: 15, d: 15, h: 120 },
    status: 'confirmed',
    color: '#f5f5f5',
    round: true,
    light: { z: 100, color: '#ffd9a8', intensity: 1.2 },
    build: ({ w, h }) => [cyl(0, 0, 0, w, h * 0.82, '#fbfbf8', 'lamp'), cyl(0, 0, h * 0.82, w, h * 0.18, '#3a3a3c', 'metal')],
  },
  {
    id: 'tv-unit',
    name: 'TV unit (BESTÅ + TV)',
    category: 'media',
    owned: true,
    product: 'IKEA BESTÅ combination: low cabinet 60 + TV bench 120 + tall cabinet 60, with the TV on the bench',
    photos: ['IKEATVFurniture.png'],
    dims: { w: 240, d: 42, h: 128 },
    status: 'estimate',
    note: 'Total 240 × 42 × 128 confirmed; the split per unit is read from the photo. The TV (≈50", 112 wide) is an estimate: measure it. Swap which side the tall cabinet is on, like the sofa footstool.',
    color: '#6d5444',
    frontClearance: 45,
    options: [
      {
        id: 'tall',
        label: 'Tall cabinet',
        default: 'right',
        choices: [
          { value: 'left', label: 'Left' },
          { value: 'right', label: 'Right' },
        ],
      },
      {
        id: 'tv',
        label: 'TV',
        default: 'yes',
        choices: [
          { value: 'yes', label: 'On the bench' },
          { value: 'none', label: 'None' },
        ],
      },
      backOption('none'),
    ],
    build: ({ w, d, h }, o) => {
      const bk = o.back === 'yes';
      // x positions for "tall on the right" (seen from the front); mirrored for "left"
      const m = o.tall === 'left' ? -1 : 1;
      const uw = w / 4; // 60 at 240 wide
      const lowX = -m * (w / 2 - uw / 2);
      const tallX = m * (w / 2 - uw / 2);
      const bw = w - 2 * uw;
      const lowH = h / 2;
      const benchH = 38;
      const out: Part[] = [
        // low cabinet: one door + open box on top
        ...ribbedCabinet(lowX, uw, d, 0, benchH, C.besta, C.walnut),
        ...openBox(lowX, uw, d, benchH, lowH - benchH, C.besta, bk),
        // TV bench: 2 drawers + 2 open compartments
        ...ribbedCabinet(-bw / 4, bw / 2, d, 0, 24, C.besta, C.walnut),
        ...ribbedCabinet(bw / 4, bw / 2, d, 0, 24, C.besta, C.walnut),
        ...openBox(-bw / 4, bw / 2, d, 24, benchH - 24, C.besta, bk),
        ...openBox(bw / 4, bw / 2, d, 24, benchH - 24, C.besta, bk),
        // tall cabinet: 2 doors + open box on top
        ...ribbedCabinet(tallX, uw, d, 0, lowH, C.besta, C.walnut),
        ...ribbedCabinet(tallX, uw, d, lowH, benchH, C.besta, C.walnut),
        ...openBox(tallX, uw, d, lowH + benchH, h - lowH - benchH, C.besta, bk),
      ];
      if (o.tv !== 'none') {
        const tw = Math.min(112, bw - 4);
        const th = 72;
        const z = benchH;
        out.push(
          box(-tw * 0.38, 0, z, 4, 25, 2, '#2a2a2a', 'metal'),
          box(tw * 0.38, 0, z, 4, 25, 2, '#2a2a2a', 'metal'),
          box(-tw * 0.38, -2, z + 2, 3, 3, 7, '#2a2a2a', 'metal'),
          box(tw * 0.38, -2, z + 2, 3, 3, 7, '#2a2a2a', 'metal'),
          box(0, -3, z + 7, tw, 5, th - 7, '#151515', 'metal'),
          box(0, -0.4, z + 7.6, tw - 1.2, 0.4, th - 8.2, '#0a0a0c', 'screen'),
        );
      }
      return out;
    },
    decor: ({ w, h }, o) => {
      const m = o.tall === 'left' ? -1 : 1;
      const uw = w / 4;
      const lowX = -m * (w / 2 - uw / 2);
      const tallX = m * (w / 2 - uw / 2);
      const bw = w - 2 * uw;
      const lowH = h / 2;
      return [
        // turntable + candle on the low cabinet, books in its open box
        box(lowX - 4, 0, lowH, 42, 32, 9, '#bfc2c4', 'metal'),
        cyl(lowX - 8, 0, lowH + 9, 30, 0.6, '#151515', 'paint'),
        box(lowX - 4, 0, lowH + 9.7, 42, 32, 0.5, '#e8eef2', 'glass'),
        ...candle(lowX + uw / 2 - 7, 8, lowH, 9, '#f4f1ea'),
        ...bookRow(lowX - uw / 2 + 3, lowX + uw / 2 - 3, 18, 40, 22, 20, 21, 0.55),
        // console + books in the bench compartments
        box(-bw / 4, 2, 26, 30, 26, 7, '#111', 'metal'),
        ...bookStack(bw / 4, 2, 26, 3, 77, 24, 18),
        // plants + books on/in the tall cabinet
        ...plant(tallX - uw / 4, -4, h, 1.3, 5, COL.potWhite),
        ...plant(tallX + uw / 4, 2, h, 0.9, 9, '#2a2a2a'),
        ...bookRow(tallX - uw / 2 + 3, tallX + uw / 2 - 3, 18, lowH + 38 + 2, 22, 20, 31, 0.65),
      ];
    },
  },
  {
    id: 'shelf',
    name: 'Floating wall shelf',
    category: 'storage',
    owned: true,
    photos: [],
    dims: { w: 110, d: 26, h: 4 },
    status: 'estimate',
    color: '#444',
    wallMounted: true,
    defaultElev: 150,
    build: ({ w, d, h }) => [box(0, 0, 0, w, d, h, '#3b3b3d')],
    decor: ({ w, h }) => [
      ...statue(-w / 2 + 12, 0, h, 1, '#b08a4a'),
      ...bookRow(-w / 2 + 22, -w / 2 + 50, 8, h, 18, 22, 41, 0.9),
      ...plant(w / 2 - 32, 0, h, 0.8, 3),
      ...statue(w / 2 - 10, 2, h, 0.8),
    ],
  },
  {
    id: 'desk',
    name: 'Desk, white',
    category: 'desks',
    owned: true,
    photos: [],
    dims: { w: 180, d: 90, h: 77 },
    status: 'confirmed',
    color: '#c9c9c9',
    build: ({ w, d, h }) => {
      const l = 9;
      return [
        box(-w / 2 + l / 2, -d / 2 + l / 2, 0, l, l, h - 5, C.deskGrey),
        box(w / 2 - l / 2, -d / 2 + l / 2, 0, l, l, h - 5, C.deskGrey),
        box(-w / 2 + l / 2, d / 2 - l / 2, 0, l, l, h - 5, C.deskGrey),
        box(w / 2 - l / 2, d / 2 - l / 2, 0, l, l, h - 5, C.deskGrey),
        box(0, 0, h - 6, w, d, 5, C.deskGrey),
        box(0, 0, h - 1, w - 1, d - 1, 1, '#f7f7f5'),
      ];
    },
    decor: ({ w, d, h }) => [
      ...workstation(10, -d / 2 + 30, h, 62),
      // orange desk lamp (photo)
      cyl(-w / 2 + 30, -d / 2 + 14, h, 14, 2, '#d8622a', 'paint'),
      cyl(-w / 2 + 30, -d / 2 + 14, h + 2, 2, 40, '#d8622a', 'metal', 1, { rz: 0.35 }),
      cyl(-w / 2 + 44, -d / 2 + 14, h + 30, 16, 16, '#d8622a', 'shade', 0.45, { rz: -1.2 }),
      ...plant(-w / 2 + 14, -d / 2 + 12, h, 0.9, 17),
      cyl(w / 2 - 40, 10, h, 8, 9, '#f5f5f2', 'ceramic'),
      box(w / 2 - 20, 12, h, 15, 21, 1.6, '#1c1c1c', 'paint', { rz: 0.15 }),
    ],
  },
  {
    id: 'chair',
    name: 'Desk chair',
    category: 'seating',
    owned: true,
    photos: [],
    dims: { w: 65, d: 65, h: 105 },
    status: 'estimate',
    color: '#333',
    round: true,
    build: ({ w, d, h }) => [
      cyl(0, 0, 0, w * 0.95, 6, COL.black, 'metal'),
      cyl(0, 0, 6, 6, 38, '#555', 'metal'),
      box(0, 2, 44, w * 0.75, d * 0.75, 7, COL.black, 'fabric'),
      box(0, -d / 2 + 6, 50, w * 0.7, 4, h - 50, '#262628', 'fabric'),
      box(-w * 0.4, 0, 51, 5, d * 0.45, 16, COL.black, 'metal'),
      box(w * 0.4, 0, 51, 5, d * 0.45, 16, COL.black, 'metal'),
    ],
  },
  {
    id: 'sheer-left',
    name: 'Sheer curtain, left',
    category: 'textiles',
    owned: true,
    photos: [],
    dims: { w: 95, d: 6, h: 256 },
    status: 'estimate',
    note: 'Optional floor-length white sheers for the living room window. Same size as the bedroom curtains.',
    color: '#f2f2f2',
    curtain: 'left',
    wallMounted: true,
    defaultElev: 1,
    build: ({ w, d, h }) => [{ shape: 'curtain', x: 0, y: 0, z: 0, w, d, h, color: '#fbfbf8', mat: 'sheer' }],
  },
  {
    id: 'sheer-right',
    name: 'Sheer curtain, right',
    category: 'textiles',
    owned: true,
    photos: [],
    dims: { w: 95, d: 6, h: 256 },
    status: 'estimate',
    note: 'Optional white sheers for the living room window.',
    color: '#f2f2f2',
    curtain: 'right',
    wallMounted: true,
    defaultElev: 1,
    build: ({ w, d, h }) => [{ shape: 'curtain', x: 0, y: 0, z: 0, w, d, h, color: '#fbfbf8', mat: 'sheer' }],
  },

  // ───────────── Bedroom ─────────────
  {
    id: 'bed',
    name: 'Bed 140 × 200',
    category: 'beds',
    owned: true,
    product: 'IKEA upholstered divan bed with headboard',
    photos: ['IKEABed.png', 'BedDimensions.png'],
    dims: { w: 140, d: 203, h: 92 },
    status: 'confirmed',
    note: 'Headboard 92 high (can be left off), top of mattress at 52, legs 15.',
    color: '#7d838c',
    options: [
      {
        id: 'headboard',
        label: 'Headboard',
        default: 'yes',
        choices: [
          { value: 'yes', label: 'With headboard' },
          { value: 'none', label: 'Without' },
        ],
      },
    ],
    build: ({ w, d, h }, o) => {
      const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => cyl(sx * (w / 2 - 8), sy * (d / 2 - 10) + 1.5, 0, 5, 15, '#222', 'wood')));
      const parts = [
        ...legs,
        box(0, 1.5, 15, w, d - 3, 18, C.bed, 'fabric'),
        box(0, 1.5, 33, w - 1, d - 4, 18, '#f1f1ee', 'fabric'),
        box(0, 1.5, 50.5, w, d - 3.5, 1.2, COL.navy, 'fabric'),
      ];
      if (o.headboard !== 'none') parts.push(box(0, -d / 2 + 4, 0, w, 8, h, C.bed, 'fabric'));
      return parts;
    },
    decor: ({ w, d }) => [
      box(0, 24, 51, w + 4, d - 50, 8, '#ebe8e1', 'fabric'),
      box(-w / 2 - 1.5, 24, 30, 3, d - 50, 24, '#ebe8e1', 'fabric'),
      box(w / 2 + 1.5, 24, 30, 3, d - 50, 24, '#ebe8e1', 'fabric'),
      box(-w / 4, -d / 2 + 30, 51, w / 2 - 10, 40, 14, '#e2ddd5', 'fabric'),
      box(w / 4, -d / 2 + 30, 51, w / 2 - 10, 40, 14, '#d9c9c2', 'fabric'),
      cushion(w / 4 - 6, -d / 2 + 44, 58, 36, '#d0587e', -0.3),
      box(0, d / 2 - 28, 59, w + 6, 42, 3, COL.terracotta, 'fabric'),
    ],
  },
  {
    id: 'bedside',
    name: 'Bedside table',
    category: 'tables',
    owned: true,
    photos: [],
    dims: { w: 40, d: 30, h: 50 },
    status: 'estimate',
    color: '#6b4a38',
    build: ({ w, d, h }) => [box(0, 0, 0, w, d, h, COL.darkWalnut, 'wood'), box(0, d / 2 - 0.4, h * 0.35, w - 6, 1, h * 0.4, '#2c1a12', 'wood')],
    decor: ({ w, h }) => [
      cyl(-w / 4, 0, h, 11, 16, '#d9cbb3', 'ceramic', 0.7),
      cyl(-w / 4, 0, h + 16, 22, 15, '#f0e9dc', 'shade', 0.7),
      ...bookStack(w / 4, 2, h, 2, 5, 14, 20),
    ],
    light: { z: 75, color: '#ffd9a8', intensity: 0.8 },
  },
  {
    id: 'bench',
    name: 'Storage bench',
    category: 'seating',
    owned: true,
    product: 'Probably IKEA. Model unknown.',
    photos: [],
    dims: { w: 100, d: 40, h: 45 },
    status: 'confirmed',
    note: 'Assumed 40 deep × 45 high.',
    color: '#c9c3b8',
    build: ({ w, d, h }) => {
      const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => cyl(sx * (w / 2 - 9), sy * (d / 2 - 7), 0, 4, 16, COL.lightOak, 'wood', 0.7)));
      return [...legs, box(0, 0, 16, w, d, h - 16 - 6, C.benchFabric, 'fabric'), box(0, 0, h - 6, w + 1, d + 1, 6, '#c4beb3', 'fabric')];
    },
    decor: ({ w, h }) => throwBlanket(-w / 4, 0, h, 40, 34, COL.sage, 0.08),
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe (PAX)',
    category: 'storage',
    owned: true,
    product: 'IKEA PAX, 100 + 75 cm frames, doors 50/50/50 + 25 mirror',
    photos: ['IKEACloset.png'],
    dims: { w: 175, d: 60, h: 201 },
    status: 'confirmed',
    note: 'Hinged doors need about 50 cm of free space in front.',
    color: '#6a4c3c',
    frontClearance: 50,
    build: ({ w, d, h }) => {
      const wide = ((w - PAX_MIRROR) / 3) * 2; // the 100 cm frame at 175 wide
      return [...paxWide(-w / 2 + wide / 2, wide, d, h), ...paxNarrow(wide / 2, w - wide, d, h)];
    },
    decor: ({ w, h }) => [paxBox(-w / 4, h), paxBlanket(w / 4, h)],
  },
  {
    id: 'wardrobe-wide',
    name: 'Wardrobe, wide part (PAX)',
    category: 'storage',
    owned: true,
    product: 'IKEA PAX, 100 cm frame, doors 50/50',
    photos: ['IKEACloset.png'],
    dims: { w: 100, d: 60, h: 201 },
    status: 'confirmed',
    note: 'The wide part of the wardrobe on its own. Use it with the mirror part instead of the full wardrobe. Hinged doors need about 50 cm of free space in front.',
    color: '#6a4c3c',
    frontClearance: 50,
    build: ({ w, d, h }) => paxWide(0, w, d, h),
    decor: ({ h }) => [paxBox(0, h)],
  },
  {
    id: 'wardrobe-narrow',
    name: 'Wardrobe, mirror part (PAX)',
    category: 'storage',
    owned: true,
    product: 'IKEA PAX, 75 cm frame, door 50 + 25 mirror',
    photos: ['IKEACloset.png'],
    dims: { w: 75, d: 60, h: 201 },
    status: 'confirmed',
    note: 'The narrow part of the wardrobe, with the mirror, on its own. Use it with the wide part instead of the full wardrobe. Hinged doors need about 50 cm of free space in front.',
    color: '#6a4c3c',
    frontClearance: 50,
    build: ({ w, d, h }) => paxNarrow(0, w, d, h),
    decor: ({ h }) => [paxBlanket(0, h)],
  },
  {
    id: 'curtain-left',
    name: 'Curtain, left (grey)',
    category: 'textiles',
    owned: true,
    photos: [],
    dims: { w: 100, d: 6, h: 256 },
    status: 'confirmed',
    note: 'Floor length: hung from the ceiling rail, the hem just touches the floor. The width is adjustable (½ window each).',
    color: '#9aa0a6',
    curtain: 'left',
    wallMounted: true,
    defaultElev: 1,
    build: ({ w, d, h }) => [{ shape: 'curtain', x: 0, y: 0, z: 0, w, d, h, color: C.curtain, mat: 'curtain' }],
  },
  {
    id: 'curtain-right',
    name: 'Curtain, right (grey)',
    category: 'textiles',
    owned: true,
    photos: [],
    dims: { w: 100, d: 6, h: 256 },
    status: 'confirmed',
    note: 'Floor length. The width is adjustable.',
    color: '#9aa0a6',
    curtain: 'right',
    wallMounted: true,
    defaultElev: 1,
    build: ({ w, d, h }) => [{ shape: 'curtain', x: 0, y: 0, z: 0, w, d, h, color: C.curtain, mat: 'curtain' }],
  },
];
