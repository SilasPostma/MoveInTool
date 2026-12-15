import type { ItemState, Layout } from './types';

/*
 * The starting layout: your own arrangement (exported 15 Dec 2026), with the BESTÅ units + TV as one TV unit.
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
    P('tv-unit', 21, 120, -90, 0, true, { opts: { tall: 'right', tv: 'yes' } }),
    P('shelf', 317.5, 211, 90, 150, false),
    P('sofa', 314.5, 95, 90, 0, true, { opts: { footstool: 'right' } }),
    P('rug', 214, 122.5, -90),
    P('coffeetable', 218, 156.5, -90),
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
    P('bookcase', 322, 265, 180, 0, true, {}, 'bookcase~mxp2ez31a'),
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
    P('desk-walnut', 406.5, 171, -90, 0, true, {}, 'desk-walnut~mxp2dl8x4'),
    P('mirror-standing', 386.5, 310, -90, 0, true, {}, 'mirror-standing~mxp2nvzlf'),
    P('basket', 644.5, 601.5, 0, 0, true, {}, 'basket~mxp2lxncd'),
  ]);
}

export function defaultLayout(): Layout {
  return { id: 'default', name: 'Starting layout', items: defaultItems() };
}
