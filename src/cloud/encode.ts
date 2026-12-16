import type { Layout } from '../model/types';

/** JSON with sorted keys, so equal data always gives equal strings. */
export const stable = (v: unknown): string =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

export const encodeLayout = (l: Layout) => stable({ name: l.name, items: l.items, note: l.note || undefined, room: l.room && l.room !== 'standard' ? l.room : undefined });
