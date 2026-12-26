// All plan units are centimetres.
// Plan coordinates: x → east (right), y → south (down). North (the window facade) is at y = 0.
// The origin is the inside corner of the living room's west and north walls.

export type Rect = { x1: number; y1: number; x2: number; y2: number };

export type Wall = Rect & { id: string; exterior?: boolean };

export type WindowSpec = {
  id: string;
  room: string;
  /** which facade the window is in: north (opening runs along x) or west (opening runs along y) */
  wall: 'n' | 'w';
  /** the window's rect in the plan: the opening along the wall × the wall band */
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  sill: number;
  top: number;
  transom: number;
  /** which column has the opening sash */
  sash: 'left' | 'right';
  /** one narrow column instead of two (no centre mullion) */
  single?: boolean;
  /** venetian blinds (Luxaflex) in the reveal; raise/lower them like a door */
  blinds?: boolean;
};

export type DoorSpec = {
  id: string;
  label: string;
  /** opening along a horizontal wall: x range */
  a1: number;
  a2: number;
  /** y of the wall face the leaf swings out from */
  at: number;
  /** wall thickness behind the face (direction opposite to swing) */
  thickness: number;
  hinge: 'a1' | 'a2';
  /** swing direction in y: -1 = towards north, +1 = towards south */
  dir: -1 | 1;
};

export type FixedKind = 'kitchen' | 'appliance' | 'shaft' | 'storage' | 'radiator' | 'sanitary' | 'glass' | 'coats' | 'vent';

export type FixedBlock = Rect & {
  id: string;
  label: string;
  kind: FixedKind;
  z1: number;
  z2: number;
  color: string;
  /** whether furniture may not overlap it */
  solid: boolean;
  note?: string;
};

export type Room = { id: string; name: string; rects: Rect[]; floor: 'wood' | 'tile'; labelAt: [number, number] };

export type Apartment = {
  name: string;
  ceiling: number;
  floorLevel: number; // height of floor above street level (cm)
  bounds: Rect;
  rooms: Room[];
  walls: Wall[];
  windows: WindowSpec[];
  doors: DoorSpec[];
  fixed: FixedBlock[];
};

// ---------------------------------------------------------------------------
// Furniture

export type MaterialKind =
  | 'fabric'
  | 'wood'
  | 'paint'
  | 'metal'
  | 'brass'
  | 'glass'
  | 'glassblock'
  | 'mirror'
  | 'ribbed'
  | 'rug'
  | 'persian'
  | 'screen'
  | 'lamp'
  | 'shade'
  | 'leaf'
  | 'ceramic'
  | 'curtain'
  | 'sheer';

/**
 * A part in the item's local frame: x across the width, y from back (-) to front (+), z up from the item's base.
 * box: w × d × h box. cyl: vertical cylinder (w = diameter, r2 = top/bottom radius ratio).
 * sphere: ellipsoid filling w × d × h. disc: cylinder facing the front (w = diameter, d = thickness).
 * curtain: pleated panel. rx/ry/rz rotate the part around its own centre (radians).
 */
export type Part = {
  shape: 'box' | 'cyl' | 'sphere' | 'disc' | 'curtain';
  x: number;
  y: number;
  z: number; // bottom of the part
  w: number;
  d: number;
  h: number;
  color: string;
  mat: MaterialKind;
  r2?: number;
  rx?: number;
  ry?: number;
  rz?: number;
};

export type Dims = { w: number; d: number; h: number };

export type Opts = Record<string, string>;

export type Category = 'seating' | 'tables' | 'storage' | 'desks' | 'beds' | 'lighting' | 'plants' | 'decor' | 'dividers' | 'textiles' | 'media';

export type FurnitureDef = {
  id: string;
  name: string;
  category: Category;
  /** one of your own pieces (true) or an idea from the catalog (false) */
  owned: boolean;
  product?: string;
  photos: string[];
  dims: Dims;
  /** for owned pieces: whether the dimensions are confirmed (measured or IKEA spec) */
  status: 'confirmed' | 'estimate';
  note?: string;
  color: string; // plan colour
  round?: boolean;
  rug?: boolean;
  wallMounted?: boolean;
  /** small items that sit on top of whatever is under them (lamps, plants, books) */
  onSurface?: boolean;
  defaultElev?: number;
  /** clearance needed in front for doors/drawers (cm) */
  frontClearance?: number;
  curtain?: 'left' | 'right';
  /** scalable pieces: allowed range per dimension */
  resize?: { w?: [number, number]; d?: [number, number]; h?: [number, number] };
  /** extra choices, e.g. which side the sofa's footstool is on */
  options?: { id: string; label: string; choices: { value: string; label: string; /** picking this choice sets the size of the copy */ size?: Partial<Dims> }[]; default: string; /** choices are colours (hex values), shown as swatches */ swatch?: boolean }[];
  /** emits light at night */
  light?: { z: number; color: string; intensity: number };
  build: (d: Dims, o: Opts) => Part[];
  /** styling: books, plants, pillows… (toggle per piece) */
  decor?: (d: Dims, o: Opts) => Part[];
  /** extra floor area in local coordinates (e.g. the footstool in front of the sofa) */
  extraFootprint?: (d: Dims, o: Opts) => Rect[];
};

export type ItemState = {
  def: string;
  x: number;
  y: number;
  rot: number; // degrees, clockwise in the plan
  elev: number; // cm above floor
  placed: boolean;
  open?: boolean; // curtains
  decor?: boolean; // styling on/off (default on)
  size?: Dims; // per-copy size for scalable pieces
  opts?: Opts;
};

/** Versions of the apartment itself: as drawn, or with a third living room window section. */
export type RoomVersion = 'standard' | 'three-windows';

export type Layout = {
  id: string;
  name: string;
  items: Record<string, ItemState>;
  note?: string;
  /** which version of the apartment this variant is planned in; 'standard' when left out */
  room?: RoomVersion;
};
