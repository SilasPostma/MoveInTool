import { CATALOG } from './catalog';
import { OWNED } from './owned';
import type { Category, Dims, FurnitureDef, ItemState, Opts, Part } from './types';

export const FURNITURE: FurnitureDef[] = [...OWNED, ...CATALOG];
export const FURNITURE_BY_ID: Record<string, FurnitureDef> = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));

export const CATEGORIES: { id: Category; label: string; icon: string }[] = [
  { id: 'seating', label: 'Seating', icon: '🛋' },
  { id: 'tables', label: 'Tables', icon: '◫' },
  { id: 'storage', label: 'Storage & shelves', icon: '▤' },
  { id: 'desks', label: 'Desks', icon: '⌨' },
  { id: 'beds', label: 'Beds', icon: '🛏' },
  { id: 'media', label: 'TV & media', icon: '▭' },
  { id: 'lighting', label: 'Lighting', icon: '💡' },
  { id: 'plants', label: 'Plants', icon: '🌿' },
  { id: 'decor', label: 'Decor & mirrors', icon: '◐' },
  { id: 'dividers', label: 'Room dividers', icon: '▥' },
  { id: 'textiles', label: 'Rugs & curtains', icon: '▦' },
];

export const OPEN_CURTAIN_WIDTH = 32;

/** Size of one copy: its own size (scalable pieces), else a measured correction, else the catalogue size. */
export function dimsFor(def: FurnitureDef, overrides: Record<string, Dims>, item?: ItemState): Dims {
  const d = item?.size ?? overrides[def.id] ?? def.dims;
  if (def.round && !def.resize?.d) return { ...d, d: d.w };
  return d;
}

export function optsFor(def: FurnitureDef, item?: ItemState): Opts {
  const o: Opts = {};
  for (const opt of def.options ?? []) o[opt.id] = item?.opts?.[opt.id] ?? opt.default;
  return o;
}

/** Plan colour of one copy: its chosen colour if the piece has a colour option. */
export const colorFor = (def: FurnitureDef, opts: Opts) => (def.options?.some((o) => o.id === 'color' && o.swatch) ? opts.color : def.color);

export const hasDecor = (def: FurnitureDef, item?: ItemState) => !!def.decor && item?.decor !== false;

/** All parts of a piece, with or without its styling. */
export function partsFor(def: FurnitureDef, dims: Dims, opts: Opts, decor: boolean): Part[] {
  const parts = def.build(dims, opts);
  return decor && def.decor ? parts.concat(def.decor(dims, opts)) : parts;
}
