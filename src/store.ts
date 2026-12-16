import { create } from 'zustand';
import { lockedBy, refuseEdit } from './cloud/account';
import { persist } from 'zustand/middleware';
import { DEFAULT_DIMS, DEFAULT_ITEMS, defaultItems, defaultLayouts } from './model/defaultLayout';
import { FURNITURE, FURNITURE_BY_ID } from './model/furniture';
import type { RoomVersion } from './model/apartment';
import type { Dims, ItemState, Layout } from './model/types';

type Snapshot = { layouts: Record<string, Layout>; dims: Record<string, Dims> };

export type ViewMode = 'split' | 'plan' | '3d';
export type CamMode = 'orbit' | 'walk';

type State = {
  layouts: Record<string, Layout>;
  activeId: string;
  dims: Record<string, Dims>;
  selection: string[];
  view: ViewMode;
  cam: CamMode;
  wallsCut: boolean;
  hour: number;
  seated: boolean;
  /** share of the width the plan gets in the 2D + 3D view, in % */
  split: number;
  walkStart: { x: number; y: number; yaw: number } | null;
  /** what the walker looks at and can open/close with E (shown as a hint) */
  walkHint: string | null;
  /** open/closed per door id (not part of a layout) */
  doors: Record<string, boolean>;
  /** collapsed panel sections, by key */
  collapsed: Record<string, boolean>;
  past: Snapshot[];
  future: Snapshot[];

  // derived helpers
  items: () => Record<string, ItemState>;

  // selection
  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;

  // edits
  checkpoint: () => void;
  patchItems: (patches: Record<string, Partial<ItemState>>, history?: boolean) => void;
  rotate: (ids: string[], delta: number) => void;
  setPlaced: (id: string, placed: boolean) => void;
  setDims: (id: string, dims: Dims | null) => void;
  /** add a copy of a piece (catalog items can be added any number of times); returns the new id */
  addItem: (defId: string, x: number, y: number, extra?: Partial<ItemState>) => string;
  duplicate: (ids: string[]) => void;
  /** take pieces out of the plan: your own furniture goes back to the inventory, catalog copies are deleted */
  removeItems: (ids: string[]) => void;
  setShowDecor: (v: boolean) => void;
  showDecor: boolean;

  // layouts
  switchLayout: (id: string) => void;
  /** 'copy' = this layout, 'start' = the starting arrangement, 'empty' = nothing placed */
  newLayout: (name: string, from: 'copy' | 'start' | 'empty') => void;
  /** rename a layout (the active one by default) */
  renameLayout: (name: string, id?: string) => void;
  /** delete a layout (the active one by default); the last one stays */
  deleteLayout: (id?: string) => void;
  resetLayout: () => void;
  setNote: (id: string, note: string) => void;
  importData: (json: string) => string | null;
  exportData: () => string;

  undo: () => void;
  redo: () => void;

  // view
  setView: (v: ViewMode) => void;
  setCam: (c: CamMode) => void;
  setWallsCut: (v: boolean) => void;
  setHour: (h: number) => void;
  setSeated: (v: boolean) => void;
  setSplit: (pct: number) => void;
  /** the apartment version of the active variant (two or three living room windows) */
  setRoom: (v: RoomVersion) => void;
  walkFrom: (x: number, y: number, yaw?: number) => void;
  setWalkHint: (h: string | null) => void;
  toggleDoor: (id: string) => void;
  /** open or close several doors (or blinds: open = raised) at once */
  setDoors: (ids: string[], open: boolean) => void;
  setAllCurtains: (open: boolean) => void;
  toggleCollapsed: (key: string) => void;
};

/** Doors start closed for the front door and open inside the apartment. */
export const defaultDoorOpen = (id: string) => id !== 'door-front' && !id.startsWith('blinds');

const MAX_HISTORY = 100;
const snap = (s: State): Snapshot => ({ layouts: s.layouts, dims: s.dims });

/** Undo leaves other people's variants alone, and keeps written notes. */
const keepNotes = (layouts: Record<string, Layout>, current: Record<string, Layout>) =>
  Object.fromEntries(Object.entries(layouts).map(([id, l]) => [id, !current[id] ? l : lockedBy(id) ? current[id] : { ...l, note: current[id].note }]));

/**
 * Bring a (possibly older) layout up to date: every one of your own pieces has an entry,
 * entries know which piece they are, and the separate footstool (v1) became an option of the sofa.
 */
export function complete(layout: Layout): Layout {
  const defaults = defaultItems();
  const items: Record<string, ItemState> = {};
  const src = { ...layout.items };
  // v2 → v3: the three BESTÅ units and the TV became one 'tv-unit' piece (tall cabinet left or right)
  const bench = src['besta-bench'];
  if (bench && !src['tv-unit']) {
    const tall = src['besta-tall'];
    let side = 'right';
    if (tall) {
      const r = (bench.rot * Math.PI) / 180;
      const lx = (tall.x - bench.x) * Math.cos(r) + (tall.y - bench.y) * Math.sin(r);
      if (lx < 0) side = 'left';
    }
    src['tv-unit'] = { def: 'tv-unit', x: bench.x, y: bench.y, rot: bench.rot, elev: 0, placed: bench.placed, opts: { tall: side, tv: src['tv']?.placed === false ? 'none' : 'yes' } };
  }
  for (const [uid, it] of Object.entries(src)) {
    const def = it.def ?? uid;
    if (!FURNITURE_BY_ID[def]) continue; // e.g. the v1 'footstool'
    items[uid] = { ...it, def };
    // v3: curtains are floor length now (they used to hang 45 cm above the floor)
    if (FURNITURE_BY_ID[def].curtain && it.elev === 45) items[uid].elev = 1;
  }
  const old = layout.items['footstool'] as ItemState | undefined;
  if (old && items.sofa && !items.sofa.opts) items.sofa = { ...items.sofa, opts: { footstool: old.placed ? 'right' : 'none' } };
  for (const f of FURNITURE) if (f.owned && !Object.values(items).some((it) => it.def === f.id)) items[f.id] = { ...(defaults[f.id] ?? { def: f.id, x: 180, y: 300, rot: 0, elev: f.defaultElev ?? 0 }), placed: false };
  return { ...layout, items };
}

let uidCounter = 0;
const newUid = (defId: string, items: Record<string, ItemState>) => {
  let id;
  do id = `${defId}~${Date.now().toString(36)}${(uidCounter++).toString(36)}`;
  while (items[id]);
  return id;
};

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const remember = () => set((s) => ({ past: [...s.past.slice(-MAX_HISTORY), snap(s)], future: [] }));
      return {
      layouts: defaultLayouts(),
      activeId: 'default',
      dims: DEFAULT_DIMS,
      selection: [],
      view: 'split',
      cam: 'orbit',
      wallsCut: true,
      hour: 13,
      seated: false,
      split: 50,
      walkStart: null,
      walkHint: null,
      doors: {},
      collapsed: {},
      past: [],
      future: [],

      items: () => get().layouts[get().activeId].items,

      select: (ids) => set({ selection: ids }),
      toggleSelect: (id) => {
        const sel = get().selection;
        set({ selection: sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id] });
      },

      checkpoint: () => {
        if (!lockedBy(get().activeId)) remember();
      },

      patchItems: (patches, history = false) => {
        if (refuseEdit(get().activeId)) return;
        if (history) get().checkpoint();
        set((s) => {
          const layout = s.layouts[s.activeId];
          const items = { ...layout.items };
          for (const [id, patch] of Object.entries(patches)) items[id] = { ...items[id], ...patch };
          return { layouts: { ...s.layouts, [s.activeId]: { ...layout, items } } };
        });
      },

      rotate: (ids, delta) => {
        const items = get().items();
        const patches: Record<string, Partial<ItemState>> = {};
        if (ids.length === 1) {
          const it = items[ids[0]];
          patches[ids[0]] = { rot: norm(it.rot + delta) };
        } else if (ids.length > 1) {
          // rotate the group around its centre
          const pts = ids.map((id) => items[id]);
          const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
          const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
          const r = (delta * Math.PI) / 180;
          for (const id of ids) {
            const p = items[id];
            const dx = p.x - cx;
            const dy = p.y - cy;
            patches[id] = { x: cx + dx * Math.cos(r) - dy * Math.sin(r), y: cy + dx * Math.sin(r) + dy * Math.cos(r), rot: norm(p.rot + delta) };
          }
        }
        get().patchItems(patches, true);
      },

      setPlaced: (id, placed) => get().patchItems({ [id]: { placed } }, true),

      addItem: (defId, x, y, extra = {}) => {
        if (refuseEdit(get().activeId)) return '';
        const def = FURNITURE_BY_ID[defId];
        const items = get().items();
        // any piece can be placed several times; an own piece that is stored away is put back first
        const uid = def.owned && items[defId] && !items[defId].placed ? defId : newUid(defId, items);
        const prev = items[uid];
        get().patchItems({ [uid]: { def: defId, x, y, rot: prev?.rot ?? 0, elev: def.defaultElev ?? 0, ...(prev?.opts ? { opts: prev.opts } : {}), ...extra, placed: true } }, true);
        set({ selection: [uid] });
        return uid;
      },

      duplicate: (ids) => {
        if (refuseEdit(get().activeId)) return;
        const items = get().items();
        const patches: Record<string, Partial<ItemState>> = {};
        const created: string[] = [];
        for (const id of ids) {
          const it = items[id];
          const def = FURNITURE_BY_ID[it?.def];
          if (!it || !def) continue;
          const uid = newUid(it.def, { ...items, ...(patches as Record<string, ItemState>) });
          patches[uid] = { ...structuredClone(it), x: it.x + 20, y: it.y + 20 };
          created.push(uid);
        }
        if (!created.length) return;
        get().patchItems(patches, true);
        set({ selection: created });
      },

      removeItems: (ids) => {
        if (refuseEdit(get().activeId)) return;
        get().checkpoint();
        set((s) => {
          const layout = s.layouts[s.activeId];
          const items = { ...layout.items };
          for (const id of ids) {
            const def = FURNITURE_BY_ID[items[id]?.def];
            if (!def) continue;
            // the original of your own piece goes back to the inventory; extra copies are deleted
            if (def.owned && id === def.id) items[id] = { ...items[id], placed: false };
            else delete items[id];
          }
          return { layouts: { ...s.layouts, [s.activeId]: { ...layout, items } }, selection: s.selection.filter((x) => !ids.includes(x)) };
        });
      },

      showDecor: true,
      setShowDecor: (showDecor) => set({ showDecor }),

      setDims: (id, dims) => {
        if (refuseEdit(get().activeId)) return;
        get().checkpoint();
        set((s) => {
          const next = { ...s.dims };
          if (dims) next[id] = dims;
          else delete next[id];
          return { dims: next };
        });
      },

      switchLayout: (id) => set({ activeId: id, selection: [] }),
      newLayout: (name, from) => {
        remember();
        const id = `l${Date.now().toString(36)}`;
        // empty: your own pieces all wait in the "In this layout" list, unplaced
        const items = from === 'copy' ? structuredClone(get().items()) : complete({ id, name, items: from === 'empty' ? {} : defaultItems() }).items;
        // a new variant is planned in the same version of the apartment as the one you were looking at
        const room = get().layouts[get().activeId]?.room;
        set((s) => ({ layouts: { ...s.layouts, [id]: { id, name, items, ...(room ? { room } : {}) } }, activeId: id, selection: [] }));
      },
      renameLayout: (name, id) =>
        set((s) => {
          const key = id ?? s.activeId;
          if (lockedBy(key)) return {};
          return s.layouts[key] ? { layouts: { ...s.layouts, [key]: { ...s.layouts[key], name } } } : {};
        }),
      deleteLayout: (id) => {
        const s = get();
        const key = id ?? s.activeId;
        if (Object.keys(s.layouts).length <= 1 || !s.layouts[key] || refuseEdit(key)) return;
        remember();
        const layouts = { ...s.layouts };
        delete layouts[key];
        const activeId = key === s.activeId ? Object.keys(layouts)[0] : s.activeId;
        set({ layouts, activeId, selection: key === s.activeId ? [] : s.selection });
      },
      resetLayout: () => {
        if (refuseEdit(get().activeId)) return;
        remember();
        set((s) => ({ layouts: { ...s.layouts, [s.activeId]: { ...s.layouts[s.activeId], items: complete({ id: s.activeId, name: '', items: (DEFAULT_ITEMS[s.activeId] ?? defaultItems)() }).items } }, selection: [] }));
      },

      setNote: (id, note) => {
        if (!refuseEdit(id)) set((s) => ({ layouts: { ...s.layouts, [id]: { ...s.layouts[id], note: note || undefined } } }));
      },

      exportData: () => {
        const s = get();
        return JSON.stringify({ app: 'MoveInTool', version: 2, exported: new Date().toISOString(), layouts: s.layouts, activeId: s.activeId, dims: s.dims }, null, 2);
      },
      importData: (json) => {
        try {
          const data = JSON.parse(json);
          if (!data.layouts || typeof data.layouts !== 'object') return 'This file has no layouts.';
          remember();
          const layouts: Record<string, Layout> = {};
          for (const [id, l] of Object.entries(data.layouts as Record<string, Layout>)) layouts[id] = complete({ ...l, id });
          // an import never changes someone else's variant
          for (const [id, l] of Object.entries(get().layouts)) if (lockedBy(id)) layouts[id] = l;
          const activeId = data.activeId && layouts[data.activeId] ? data.activeId : Object.keys(layouts)[0];
          set({ layouts, activeId, dims: data.dims ?? {}, selection: [] });
          return null;
        } catch (e) {
          return `Could not read the file: ${(e as Error).message}`;
        }
      },

      undo: () => {
        const s = get();
        const prev = s.past[s.past.length - 1];
        if (!prev) return;
        set({ ...prev, layouts: keepNotes(prev.layouts, s.layouts), past: s.past.slice(0, -1), future: [snap(s), ...s.future], activeId: prev.layouts[s.activeId] ? s.activeId : Object.keys(prev.layouts)[0] });
      },
      redo: () => {
        const s = get();
        const next = s.future[0];
        if (!next) return;
        set({ ...next, layouts: keepNotes(next.layouts, s.layouts), past: [...s.past, snap(s)], future: s.future.slice(1), activeId: next.layouts[s.activeId] ? s.activeId : Object.keys(next.layouts)[0] });
      },

      setView: (view) => set({ view }),
      setCam: (cam) => set({ cam }),
      setWallsCut: (wallsCut) => set({ wallsCut }),
      setHour: (hour) => set({ hour }),
      setSeated: (seated) => set({ seated }),
      setSplit: (split) => set({ split }),
      setRoom: (room) => {
        const s = get();
        if (refuseEdit(s.activeId) || (s.layouts[s.activeId].room ?? 'standard') === room) return;
        remember();
        set((st) => ({ layouts: { ...st.layouts, [st.activeId]: { ...st.layouts[st.activeId], room: room === 'standard' ? undefined : room } } }));
      },
      walkFrom: (x, y, yaw = 0) => set((s) => ({ walkStart: { x, y, yaw }, cam: 'walk', view: s.view === 'plan' ? 'split' : s.view })),
      setWalkHint: (walkHint) => {
        if (get().walkHint !== walkHint) set({ walkHint });
      },
      toggleDoor: (id) => set((s) => ({ doors: { ...s.doors, [id]: !(s.doors[id] ?? defaultDoorOpen(id)) } })),
      setDoors: (ids, open) => set((s) => ({ doors: { ...s.doors, ...Object.fromEntries(ids.map((id) => [id, open])) } })),
      setAllCurtains: (open) => {
        const items = get().items();
        const patches: Record<string, Partial<ItemState>> = {};
        for (const [id, it] of Object.entries(items)) if (it.placed && FURNITURE_BY_ID[it.def]?.curtain) patches[id] = { open };
        get().patchItems(patches, true);
      },
      toggleCollapsed: (key) => set((s) => ({ collapsed: { ...s.collapsed, [key]: !s.collapsed[key] } })),
      };
    },
    {
      name: 'moveintool-v1',
      version: 2,
      migrate: (p) => p as State,
      partialize: (s) => ({ doors: s.doors, collapsed: s.collapsed, showDecor: s.showDecor, layouts: s.layouts, activeId: s.activeId, dims: s.dims, view: s.view, hour: s.hour, wallsCut: s.wallsCut, split: s.split, }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        const layouts: Record<string, Layout> = {};
        // the single default used to be called 'Starting layout'
        for (const [id, l] of Object.entries(p.layouts ?? current.layouts)) layouts[id] = complete(id === 'default' && l.name === 'Starting layout' ? { ...l, name: 'Variant 1' } : l);
        const activeId = p.activeId && layouts[p.activeId] ? p.activeId : Object.keys(layouts)[0];
        return { ...current, ...p, layouts, activeId };
      },
    },
  ),
);

function norm(deg: number) {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return Math.round(d * 100) / 100;
}

/** Hook: the current layout's items. */
export const useItems = () => useStore((s) => s.layouts[s.activeId].items);
