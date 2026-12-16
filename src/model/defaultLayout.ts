import type { Dims, ItemState, Layout } from './types';

/*
 * The two layouts a new visitor starts with (exported 16 Dec 2026).
 * Variant 1 is the original arrangement with extra decoration; variant 2 is the alternative.
 * Keys are copy ids; for your own pieces the id is the piece's id, catalog copies have their own ids.
 * rot = 0 means the item's front faces south (into the room from the window wall).
 * rot = 90 means the front faces west, -90 east, 180 north.
 */
const P = (def: string, x: number, y: number, rot: number, elev = 0, placed = true, extra: Partial<ItemState> = {}, uid = def): [string, ItemState] => [
  uid,
  { def, x, y, rot, elev, placed, ...extra },
];

export function defaultItems(): Record<string, ItemState> {
  return Object.fromEntries([
    // Living room: TV wall against the west wall, sofa against the partition facing it, dining table in the middle.
    P('tv-unit', 21, 120, -90, 0, true, { opts: { tall: 'right', tv: 'yes', back: 'yes' } }),
    P('shelf', 317.5, 211, 90, 150, false),
    P('sofa', 314.5, 95, 90, 0, true, { opts: { footstool: 'right' } }),
    P('rug', 214, 122.5, -90),
    P('coffeetable', 218, 156.5, 90),
    P('floorlamp', 294.5, 218, 0),
    P('desk', 419, 240, -90, 0, false),
    P('sheer-left', 89.5, 3, 0, 1, true, { open: true }),
    P('sheer-right', 171.5, 3, 0, 1, true, { open: true }),
    P('plant-olive', 332, 220, 0, 0, true, {}, 'plant-olive~mxp2d05g3'),
    P('dining-table', 265.5, 374.5, 0, 0, true, {}, 'dining-table~mxp2dz715'),
    P('dining-chair', 226, 331, 0, 0, true, {}, 'dining-chair~mxp2e5ti6'),
    P('dining-chair', 304, 329.5, 0, 0, true, {}, 'dining-chair~mxp2e7xx7'),
    P('dining-chair', 302.5, 421, 180, 0, true, {}, 'dining-chair~mxp2ea4t8'),
    P('dining-chair', 224.5, 419, 180, 0, true, {}, 'dining-chair~mxp2eddp9'),
    P('bookcase', 322, 265, 180, 0, true, { opts: { back: 'none' }, decor: true }, 'bookcase~mxp2ez31a'),
    P('wall-art', 293.5, 1.5, 0, 110, true, {}, 'wall-art~mxp2m2vce'),

    // Bedroom: bed against the window wall, desk + chair by the partition, wardrobe on the east wall.
    P('bed', 580, 108.5, 0),
    P('bedside', 490, 22, 180),
    P('bench', 577.5, 230, 180),
    P('chair', 438.5, 157.5, 90),
    P('wardrobe', 655, 374.5, 90),
    P('curtain-left', 515, 4, 0, 1, true, { open: true }),
    P('curtain-right', 620, 4, 0, 1, true, { open: true }),
    P('rug-round', 488, 325, 0, 0, true, {}, 'rug-round~mxp27t1o1'),
    P('desk-walnut', 406.5, 171, -90, 0, true, { decor: true }, 'desk-walnut~mxp2dl8x4'),
    P('mirror-standing', 386.5, 310, -90, 0, true, {}, 'mirror-standing~mxp2nvzlf'),
    P('basket', 644.5, 601.5, 0, 0, true, {}, 'basket~mxp2lxncd'),

    // Decoration: plants, a gallery wall on the west wall, ornaments on the worktop, a mirror by the coats.
    P('gallery-wall', 1.5, 288.5, -90, 115, true, { opts: { mix: 'mixed', seed: '5' }, size: { w: 148, d: 3, h: 83 } }, 'gallery-wall~deco'),
    P('plant-monstera', 40.5, 318, 0, 0, true, {}, 'plant-monstera~deco'),
    P('pouf', 232, 222, 0, 0, true, {}, 'pouf~deco'),
    P('statues', 33.5, 457.5, 0, 91, true, {}, 'statues~deco'),
    P('plant-snake', 48, 562, 90, 91, true, {}, 'plant-snake~deco'),
    P('mirror-round', 317.5, 588.5, 180, 120, true, {}, 'mirror-round~deco'),
    P('lamp-table', 490, 22, 0, 50, true, {}, 'lamp-table~deco'),
    P('rug-wool', 478, 150, 90, 0, true, { size: { w: 165, d: 60, h: 1.5 }, opts: { color: '#2c3e5c' } }, 'rug-wool~deco'),
    P('plant-hanging', 654, 38, 0, 150, true, {}, 'plant-hanging~mxqf0b8o0'),
    P('bedside', 670, 27, -90, 0, true, {}, 'bedside~mxqf0ngs1'),
  ]);
}

export function variant2Items(): Record<string, ItemState> {
  return Object.fromEntries([
    // Living room: dining table by the window, sofa and TV further back, bookcase along the partition.
    P('tv-unit', 21, 251.5, -90, 0, true, { opts: { tall: 'left', tv: 'yes', back: 'yes' } }),
    P('shelf', 317.5, 211, 90, 150, false),
    P('sofa', 314.5, 307, 90, 0, true, { opts: { footstool: 'left' } }),
    P('rug', 189.5, 310, -90),
    P('coffeetable', 218, 253.5, -90),
    P('floorlamp', 288.5, 191.5, 0),
    P('desk', 419, 240, -90, 0, false),
    P('sheer-left', 89.5, 3, 0, 1, true, { open: false }),
    P('sheer-right', 171.5, 3, 0, 1, true, { open: false }),
    P('dining-table', 178.5, 103.5, 0, 0, true, {}, 'dining-table~mxp2dz715'),
    P('dining-chair', 140.5, 55, 0, 0, true, {}, 'dining-chair~mxp2e5ti6'),
    P('dining-chair', 217, 57.5, 0, 0, true, {}, 'dining-chair~mxp2e7xx7'),
    P('dining-chair', 222, 136, 180, 0, true, {}, 'dining-chair~mxp2ea4t8'),
    P('dining-chair', 136, 141.5, 180, 0, true, {}, 'dining-chair~mxp2eddp9'),
    P('bookcase', 347, 72, 90, 0, true, { opts: { back: 'yes' }, decor: true, size: { w: 144, d: 30, h: 180 } }, 'bookcase~mxp2ez31a'),
    P('wall-art', 272.5, 1.5, 0, 110, true, {}, 'wall-art~mxp2m2vce'),
    P('gallery-wall', 360.5, 306, 90, 105, true, { opts: { mix: 'mixed', seed: '6', color: '#5b3a26' }, size: { w: 117, d: 3, h: 80 } }, 'gallery-wall~mxp5v6h31'),
    P('gallery-wall', 683.5, 123.5, 90, 105, true, { opts: { mix: 'same', seed: '2', color: '#5b3a26' }, size: { w: 132, d: 3, h: 74 } }, 'gallery-wall~mxp618157'),
    P('sideboard', 308, 430, 0, 0, true, { size: { w: 108, d: 42, h: 56 } }, 'sideboard~mxp5e9zf2'),
    P('pouf', 337, 177, 0, 0, true, {}, 'pouf~mxp5lgll0'),
    P('plant-monstera', 337.5, 174.5, 0, 40, true, {}, 'plant-monstera~mxp5morn3'),
    P('plant-monstera', 37.5, 49.5, 0, 0, true, {}, 'plant-monstera~mxp50enm5'),
    P('plant-snake', 34, 562, 90, 90, true, {}, 'plant-snake~mxp5yl015'),
    P('statues', 33.5, 457.5, 0, 90, true, {}, 'statues~mxp5z6mu6'),
    P('mirror-round', 317.5, 588.5, 180, 120, true, {}, 'mirror-round~mxp5uofa0'),
    P('mirror-standing', 386.5, 331, -90, 0, true, {}, 'mirror-standing~mxp5waaa3'),

    // Bedroom: bed turned around, wardrobe by the partition, desk on the east wall.
    P('bed', 590, 108.5, 180, 0, true, { opts: { headboard: 'none' } }),
    P('bedside', 455, 186, 180, 0, false),
    P('bench', 577.5, 230, 180, 0, false),
    P('chair', 624, 375.5, -90),
    P('wardrobe', 405, 188.5, -90),
    P('curtain-left', 515, 4, 0, 1, true, { open: false }),
    P('curtain-right', 620, 4, 0, 1, true, { open: false }),
    P('rug-round', 500, 359, 0, 0, true, {}, 'rug-round~mxp27t1o1'),
    P('rug-wool', 478, 188.5, 90, 0, true, { size: { w: 165, d: 60, h: 1.5 }, opts: { color: '#2c3e5c' } }, 'rug-wool~mxp5ogwc4'),
    P('desk-walnut', 652.5, 371, 90, 0, true, {}, 'desk-walnut~mxp4t2vc3'),
    P('dresser', 580, 230, 0, 0, true, { decor: true, size: { w: 120, d: 40, h: 74 } }, 'dresser~mxp5g0is3'),
    P('plant-fig', 492.5, 34.5, 0, 0, true, {}, 'plant-fig~mxp5xtdc4'),
    P('basket', 644.5, 601.5, 0, 0, true, {}, 'basket~mxp2lxncd'),
  ]);
}

/** Measured corrections to catalogue sizes, used by both layouts. */
export const DEFAULT_DIMS: Record<string, Dims> = {
  'mirror-standing': { w: 80, d: 25, h: 170 },
  'plant-snake': { w: 20, d: 20, h: 60 },
  bed: { w: 140, d: 203, h: 92 },
};

/** The starting arrangement of each default layout, by layout id (for "reset"). */
export const DEFAULT_ITEMS: Record<string, () => Record<string, ItemState>> = {
  default: defaultItems,
  'variant-2': variant2Items,
};

export function defaultLayouts(): Record<string, Layout> {
  return {
    default: { id: 'default', name: 'Variant 1', items: defaultItems() },
    'variant-2': { id: 'variant-2', name: 'Variant 2', items: variant2Items() },
  };
}
