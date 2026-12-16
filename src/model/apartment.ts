import type { Apartment, Wall, WindowSpec } from './types';

/*
 * A 1-bedroom apartment of about 47–49 m², on the top (10th) floor of a residential building.
 * Traced from ReferenceImages/Floorplan.jpeg (≈14.4 mm per screenshot pixel), with the printed
 * dimensions used wherever the drawing has them:
 *   living room interior width 3623, partition 118, bedroom 836 + 2274 = 3110 wide,
 *   depth 7100 (living room), bedroom 1012 + 3608 = 4620 deep, bathroom ≈ 2200–2400.
 * Positions marked "≈" are read off the drawing or the photos of a similar unit and still need checking.
 *
 * It is a corner unit, facing north (and west).
 * Coordinates are in cm. x runs east, y runs south. y = 0 is the inside face of the north (window) facade.
 */
export const APARTMENT: Apartment = {
  name: '1-bedroom apartment · top-floor corner',
  ceiling: 260, // assumed: Bouwbesluit minimum for new builds, not yet measured
  floorLevel: 3000,
  bounds: { x1: -30, y1: -30, x2: 715, y2: 725 },

  rooms: [
    { id: 'living', name: 'Living + kitchen', rects: [{ x1: 0, y1: 0, x2: 362, y2: 710 }], floor: 'wood', labelAt: [250, 440] },
    { id: 'hall', name: 'Hall', rects: [{ x1: 362, y1: 472, x2: 487, y2: 569 }], floor: 'wood', labelAt: [430, 520] },
    { id: 'bedroom', name: 'Bedroom', rects: [{ x1: 374, y1: 0, x2: 685, y2: 462 }], floor: 'wood', labelAt: [530, 330] },
    { id: 'bath', name: 'Bathroom', rects: [{ x1: 497, y1: 472, x2: 685, y2: 710 }], floor: 'tile', labelAt: [560, 610] },
    { id: 'toilet', name: 'WC', rects: [{ x1: 400, y1: 579, x2: 487, y2: 710 }], floor: 'tile', labelAt: [443, 625] },
  ],

  walls: [
    // North facade (windows cut out)
    { id: 'n1', x1: -30, y1: -30, x2: 43, y2: 0, exterior: true },
    { id: 'n2', x1: 219, y1: -30, x2: 475, y2: 0, exterior: true },
    { id: 'n3', x1: 660, y1: -30, x2: 715, y2: 0, exterior: true },
    // West facade (corner unit: a second living room window) + east
    { id: 'w1', x1: -30, y1: 0, x2: 0, y2: 87, exterior: true },
    { id: 'w2', x1: -30, y1: 171, x2: 0, y2: 725, exterior: true },
    { id: 'e', x1: 685, y1: 0, x2: 715, y2: 725, exterior: true },
    // Short wall on the north side of the coat area (next to the front door), flush with the meter cupboard
    { id: 'c1', x1: 237, y1: 590, x2: 302, y2: 597 },
    // South (corridor side), front door cut out
    { id: 's1', x1: 0, y1: 710, x2: 131, y2: 725, exterior: true },
    { id: 's2', x1: 221, y1: 710, x2: 685, y2: 725, exterior: true },
    // Living | bedroom partition
    { id: 'p1', x1: 362, y1: 0, x2: 374, y2: 472 },
    // Bedroom south wall with bedroom door + bathroom door
    { id: 'b1', x1: 374, y1: 462, x2: 378, y2: 472 },
    { id: 'b2', x1: 463, y1: 462, x2: 508, y2: 472 },
    { id: 'b3', x1: 593, y1: 462, x2: 685, y2: 472 },
    // Hall | bathroom
    { id: 'h1', x1: 487, y1: 472, x2: 497, y2: 710 },
    // WC
    { id: 't1', x1: 390, y1: 569, x2: 395, y2: 579 },
    { id: 't2', x1: 475, y1: 569, x2: 487, y2: 579 },
    { id: 't3', x1: 390, y1: 579, x2: 400, y2: 710 },
  ],

  windows: [
    // Photos: 2 columns, fixed lower panes (~75 cm), turn/tilt sash above with an outside safety bar.
    { id: 'win-living', room: 'living', wall: 'n', x1: 43, x2: 219, y1: -30, y2: 0, sill: 5, top: 235, transom: 80, sash: 'left' },
    { id: 'win-bed', room: 'bedroom', wall: 'n', x1: 475, x2: 660, y1: -30, y2: 0, sill: 5, top: 235, transom: 80, sash: 'right' },
    // Corner unit: a narrow single window in the west facade, read off the plan (≈ 87–171 from the north wall, ≈ 85 wide).
    { id: 'win-west', room: 'living', wall: 'w', x1: -30, x2: 0, y1: 87, y2: 171, sill: 5, top: 235, transom: 80, sash: 'right', single: true, blinds: true },
  ],

  doors: [
    { id: 'door-front', label: 'Front door', a1: 131, a2: 221, at: 710, thickness: 15, hinge: 'a2', dir: -1 },
    { id: 'door-bed', label: 'Bedroom door', a1: 378, a2: 463, at: 462, thickness: 10, hinge: 'a1', dir: -1 },
    { id: 'door-bath', label: 'Bathroom door', a1: 508, a2: 593, at: 462, thickness: 10, hinge: 'a2', dir: -1 },
    { id: 'door-wc', label: 'WC door', a1: 395, a2: 475, at: 569, thickness: 10, hinge: 'a2', dir: -1 },
  ],

  fixed: [
    // Kitchen along the west wall (photos: white fronts, black handles, black worktop, induction + oven, stainless sink)
    { id: 'k-tall', label: 'Fridge column', kind: 'appliance', x1: 0, y1: 379, x2: 60, y2: 439, z1: 0, z2: 215, color: '#f4f4f2', solid: true },
    { id: 'k-counter', label: 'Kitchen', kind: 'kitchen', x1: 0, y1: 439, x2: 62, y2: 710, z1: 0, z2: 91, color: '#f4f4f2', solid: true, note: 'sink ≈ y 515, induction hob + oven ≈ y 630' },
    { id: 'k-wall', label: 'Wall cabinets', kind: 'kitchen', x1: 0, y1: 439, x2: 35, y2: 710, z1: 145, z2: 215, color: '#f4f4f2', solid: true },

    // Shafts / built-ins
    { id: 'shaft-bed', label: 'Shaft', kind: 'shaft', x1: 374, y1: 0, x2: 458, y2: 101, z1: 0, z2: 260, color: '#d9d6cf', solid: true },
    { id: 'meter', label: 'Meter cupboard', kind: 'shaft', x1: 302, y1: 590, x2: 390, y2: 710, z1: 0, z2: 260, color: '#d9d6cf', solid: true, note: 'opens to the building corridor' },
    // Plan: a rail running north–south with hangers, right of the front door. Open towards the door.
    { id: 'coats', label: 'Coats & shoes', kind: 'coats', x1: 242, y1: 600, x2: 298, y2: 708, z1: 0, z2: 185, color: '#e4e0d8', solid: true, note: 'built-in rail for coats with a shoe rack below' },
    { id: 'shaft-bath', label: 'Shaft', kind: 'shaft', x1: 624, y1: 677, x2: 685, y2: 710, z1: 0, z2: 260, color: '#d9d6cf', solid: true },

    // Radiators: bedroom (photo: standing convector on the side wall next to the window) and on the living room
    // side of the coat-area wall. Sizes ≈.
    { id: 'rad-bed', label: 'Radiator ≈', kind: 'radiator', x1: 458, y1: 20, x2: 470, y2: 80, z1: 0, z2: 82, color: '#ffffff', solid: true, note: 'position from the photo' },
    { id: 'rad-coats', label: 'Radiator ≈', kind: 'radiator', x1: 243, y1: 579, x2: 297, y2: 590, z1: 12, z2: 72, color: '#ffffff', solid: true, note: 'north side of the coat area; size estimated' },
    // Narrow vent door with white (frosted) glass in the wall left of the bedroom window, just above the radiator.
    { id: 'vent-bed', label: 'Vent door', kind: 'vent', x1: 456, y1: 12, x2: 458, y2: 68, z1: 92, z2: 215, color: '#f4f4f1', solid: false, note: 'for fresh air only: opaque white glass' },

    // Bathroom + WC
    { id: 'shower', label: 'Shower', kind: 'glass', x1: 606, y1: 472, x2: 685, y2: 567, z1: 0, z2: 200, color: '#cfe3ea', solid: true },
    { id: 'vanity', label: 'Vanity', kind: 'sanitary', x1: 515, y1: 664, x2: 595, y2: 710, z1: 45, z2: 88, color: '#ffffff', solid: true },
    { id: 'towel-rad', label: 'Towel rad.', kind: 'radiator', x1: 678, y1: 590, x2: 685, y2: 650, z1: 30, z2: 180, color: '#ffffff', solid: true },
    { id: 'toilet', label: 'Toilet', kind: 'sanitary', x1: 423, y1: 652, x2: 463, y2: 710, z1: 0, z2: 42, color: '#ffffff', solid: true },
    { id: 'basin', label: 'Basin', kind: 'sanitary', x1: 450, y1: 579, x2: 484, y2: 598, z1: 70, z2: 85, color: '#ffffff', solid: true },
  ],
};

export const rectArea = (r: { x1: number; y1: number; x2: number; y2: number }) => ((r.x2 - r.x1) * (r.y2 - r.y1)) / 10000;

// ── Room versions ─────────────────────────────────────────────────────────

export type RoomVersion = 'standard' | 'three-windows';

export const ROOM_VERSIONS: { id: RoomVersion; label: string; hint: string }[] = [
  { id: 'standard', label: 'Two windows', hint: 'Living room as drawn: the double window and the corner window' },
  { id: 'three-windows', label: 'Three windows', hint: 'An extra window section to the right of the living room window' },
];

const STANDARD = { walls: APARTMENT.walls, windows: APARTMENT.windows };

/** The north facade wall right of the living room window, and the extra section that replaces part of it. */
const EXTRA_X2 = 307; // one more column as wide as those of the double window (≈ 88 cm)
const THREE_WINDOWS = {
  walls: STANDARD.walls.map((w): Wall => (w.id === 'n2' ? { ...w, x1: EXTRA_X2 } : w)),
  windows: [
    ...STANDARD.windows,
    { id: 'win-living-3', room: 'living', wall: 'n', x1: 219, x2: EXTRA_X2, y1: -30, y2: 0, sill: 5, top: 235, transom: 80, sash: 'right', single: true } satisfies WindowSpec,
  ],
};

/** Switch the apartment to another version (the walls and windows are swapped in place). */
export function applyRoom(v: RoomVersion) {
  const src = v === 'three-windows' ? THREE_WINDOWS : STANDARD;
  APARTMENT.walls = src.walls;
  APARTMENT.windows = src.windows;
}
