import { useMemo, useRef, useState } from 'react';
import { APARTMENT } from '../model/apartment';
import { CATEGORIES, FURNITURE, FURNITURE_BY_ID, dimsFor, optsFor } from '../model/furniture';
import { findIssues, placeOne, placedItems, polyBounds, surfaceUnder, type Issue } from '../model/geometry';
import type { Category, Dims, FurnitureDef, ItemState } from '../model/types';
import { DRAG_MIME, planViewport } from '../plan/PlanView';
import { useItems, useStore } from '../store';
import { useThumb } from '../three/thumbnails';

// ── Top bar ────────────────────────────────────────────────────────────────

export function TopBar() {
  const layouts = useStore((s) => s.layouts);
  const activeId = useStore((s) => s.activeId);
  const view = useStore((s) => s.view);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const st = useStore.getState();
  const fileRef = useRef<HTMLInputElement>(null);

  const download = () => {
    const blob = new Blob([st.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `moveintool-layouts-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <header className="topbar">
      <div className="brand">
        <div className="logo">⌂</div>
        <div>
          <strong>MoveInTool</strong>
          <span>1-bedroom apartment · top-floor corner</span>
        </div>
      </div>

      <div className="group">
        <select
          value={activeId}
          onChange={(e) => {
            st.switchLayout(e.target.value);
            e.target.blur(); // hand the keyboard back to the shortcuts
          }}
          title="Layout variant"
        >
          {Object.values(layouts).map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button className="icon" title="Save a copy of this layout as a new variant" onClick={() => { const n = prompt('Name for the new variant', `${layouts[activeId].name} (copy)`); if (n) st.newLayout(n, 'copy'); }}>
          ＋ Variant
        </button>
        <button className="icon" title="Start a new, completely empty variant: nothing placed (your own furniture waits in the 'In this layout' list)" onClick={() => { const n = prompt('Name for the empty variant', 'Empty'); if (n) st.newLayout(n, 'empty'); }}>
          ＋ Empty
        </button>
        <button className="icon" title="Rename this layout" onClick={() => { const n = prompt('Rename layout', layouts[activeId].name); if (n) st.renameLayout(n); }}>
          ✎
        </button>
        <button className="icon" title="Delete this layout" disabled={Object.keys(layouts).length < 2} onClick={() => confirm(`Delete "${layouts[activeId].name}"?`) && st.deleteLayout()}>
          🗑
        </button>
      </div>

      <div className="group">
        <button className="icon" onClick={st.undo} disabled={!canUndo} title="Undo (Ctrl+Z)">↶</button>
        <button className="icon" onClick={st.redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">↷</button>
      </div>

      <div className="group seg">
        {(['plan', 'split', '3d'] as const).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => st.setView(v)}>
            {v === 'plan' ? '2D' : v === 'split' ? '2D + 3D' : '3D'}
          </button>
        ))}
      </div>

      <div className="group">
        <button onClick={download} title="Download all layouts as a JSON file">Export</button>
        <button onClick={() => fileRef.current?.click()} title="Load layouts from a JSON file">Import</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const err = st.importData(await f.text());
            if (err) alert(err);
            e.target.value = '';
          }}
        />
        <button onClick={() => confirm('Put your furniture back in the starting layout and remove added catalog pieces? (You can undo this.)') && st.resetLayout()} title="Reset this layout to the starting arrangement">
          Reset
        </button>
      </div>
    </header>
  );
}

// ── Collapsible pieces ───────────────────────────────────────────────────

/** A section with a clickable header that folds it away (remembered between visits). */
function Section({ id, title, extra, children, level = 'h3' }: { id: string; title: React.ReactNode; extra?: React.ReactNode; children: React.ReactNode; level?: 'h3' | 'h4' }) {
  const closed = useStore((s) => !!s.collapsed[id]);
  const H = level;
  return (
    <section className={`fold ${closed ? 'closed' : ''}`}>
      <H className="fold-head" onClick={() => useStore.getState().toggleCollapsed(id)}>
        <span className="chev">{closed ? '▸' : '▾'}</span>
        {title}
        {extra}
      </H>
      {!closed && children}
    </section>
  );
}

/** A panel that collapses to a thin rail with a button to bring it back. */
function PanelRail({ side, label, onOpen }: { side: 'left' | 'right'; label: string; onOpen: () => void }) {
  return (
    <aside className={`rail rail-${side}`}>
      <button className="icon" title={`Show ${label}`} onClick={onOpen}>
        {side === 'left' ? '»' : '«'}
      </button>
      <span className="rail-label">{label}</span>
    </aside>
  );
}

// ── Library (left panel) ─────────────────────────────────────────────────

const fmtDims = (d: Dims, def: FurnitureDef) => (def.round ? `Ø${d.w} × ${d.h}` : `${d.w} × ${d.d} × ${d.h}`);

function Thumb({ defId, decor = true, size = 'm', opts, dims }: { defId: string; decor?: boolean; size?: 's' | 'm' | 'l'; opts?: Record<string, string>; dims?: Dims }) {
  const url = useThumb(defId, decor, opts, dims);
  const def = FURNITURE_BY_ID[defId];
  return <div className={`thumb thumb-${size}`}>{url ? <img src={url} alt={def.name} draggable={false} /> : <span className="thumb-loading" style={{ background: def.color }} />}</div>;
}

/** Add a piece near the middle of the plan view, on the nearest spot where it fits. */
function addToPlan(defId: string) {
  const def = FURNITURE_BY_ID[defId];
  const s = useStore.getState();
  const placed = placedItems(s.items(), s.dims);
  // start from the room in the middle of the view (or the living room)
  let [cx, cy] = planViewport.center;
  const inRoom = APARTMENT.rooms.find((r) => r.rects.some((rc) => cx > rc.x1 && cx < rc.x2 && cy > rc.y1 && cy < rc.y2));
  if (!inRoom || inRoom.id === 'hall') [cx, cy] = APARTMENT.rooms[0].labelAt;
  const probe = (x: number, y: number): ItemState => ({ def: defId, x, y, rot: 0, elev: def.defaultElev ?? 0, placed: true });
  let spot: [number, number] = [Math.round(cx), Math.round(cy)];
  if (!def.onSurface && !def.wallMounted) {
    // first look for a spot without any warning, then accept door-swing warnings
    outer: for (let pass = 0; pass < 2; pass++)
    for (let r = 0; r <= 400; r += 15) {
      const n = r === 0 ? 1 : Math.ceil((2 * Math.PI * r) / 15);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = Math.round(cx + Math.cos(a) * r);
        const y = Math.round(cy + Math.sin(a) * r);
        const me = placeOne('__probe', probe(x, y), s.dims);
        if (!me) break outer;
        const b = polyBounds(me.polys.flat());
        if (b.x1 < 0 || b.y1 < 0 || b.x2 > 685 || b.y2 > 710) continue;
        if (findIssues([...placed, me]).some((iss) => iss.id === '__probe' && (pass === 0 || iss.level === 'error'))) continue;
        spot = [x, y];
        break outer;
      }
    }
  }
  const extra: Partial<ItemState> = {};
  if (def.onSurface) extra.elev = surfaceUnder(spot, placed, new Set());
  s.addItem(defId, spot[0], spot[1], extra);
}

function CatalogCard({ def, count }: { def: FurnitureDef; count: number }) {
  const placedOwned = count > 0;
  const dims = useStore((s) => s.dims);
  const d = dimsFor(def, dims);
  const inPlan = def.owned ? placedOwned : count > 0;
  return (
    <button
      className={`card ${inPlan ? 'inplan' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_MIME, def.id);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => addToPlan(def.id)}
      title={def.owned && placedOwned ? 'Already in the plan: click to add another one, or drag it onto the plan' : 'Click to add, or drag it onto the plan'}
    >
      <Thumb defId={def.id} />
      <span className="card-name">{def.name}</span>
      <span className="card-dims">
        {fmtDims(d, def)}
        {def.resize && <i title="Scalable"> ⇲</i>}
      </span>
      {def.owned && <span className="tag mine">{count > 1 ? `✓ ${count}× placed` : placedOwned ? '✓ placed' : 'mine'}</span>}
      {!def.owned && count > 0 && <span className="tag count">{count}× in plan</span>}
    </button>
  );
}

function Catalog() {
  const items = useItems();
  const [q, setQ] = useState('');
  const [who, setWho] = useState<'all' | 'mine' | 'ideas'>('all');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of Object.values(items)) if (it.placed) m.set(it.def, (m.get(it.def) ?? 0) + 1);
    return m;
  }, [items]);
  const ql = q.trim().toLowerCase();
  const list = FURNITURE.filter(
    (f) =>
      (who === 'all' || (who === 'mine') === f.owned) &&
      (cat === 'all' || f.category === cat) &&
      (!ql || `${f.name} ${f.product ?? ''} ${f.category}`.toLowerCase().includes(ql)),
  );
  const cats = CATEGORIES.filter((c) => list.some((f) => f.category === c.id));
  return (
    <div className="catalog">
      <div className="catalog-tools">
        <input className="search" placeholder="Search pieces…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        <div className="seg small">
          {(['all', 'mine', 'ideas'] as const).map((w) => (
            <button key={w} className={who === w ? 'on' : ''} onClick={() => setWho(w)}>
              {w === 'all' ? 'All' : w === 'mine' ? 'My furniture' : 'Ideas'}
            </button>
          ))}
        </div>
        <div className="chips">
          <button className={cat === 'all' ? 'chip on' : 'chip'} onClick={() => setCat('all')}>All</button>
          {CATEGORIES.map((c) => (
            <button key={c.id} className={cat === c.id ? 'chip on' : 'chip'} onClick={() => setCat(cat === c.id ? 'all' : c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {cats.length === 0 && <p className="muted pad">Nothing matches “{q}”.</p>}
      {cats.map((c) => (
        <Section key={c.id} id={`cat:${c.id}`} title={c.label} extra={<span className="muted">{list.filter((f) => f.category === c.id).length}</span>}>
          <div className="cards">
            {list
              .filter((f) => f.category === c.id)
              .map((f) => (
                <CatalogCard key={f.id} def={f} count={counts.get(f.id) ?? 0} />
              ))}
          </div>
        </Section>
      ))}
      <p className="muted pad small">Click a piece to drop it in the middle of the plan, or drag it to where you want it. Pieces marked ⇲ are scalable.</p>
    </div>
  );
}

function roomOf(x: number, y: number) {
  const r = APARTMENT.rooms.find((r) => r.rects.some((rc) => x >= rc.x1 && x <= rc.x2 && y >= rc.y1 && y <= rc.y2));
  return r?.name ?? 'Elsewhere';
}

function InPlan({ issues }: { issues: Issue[] }) {
  const items = useItems();
  const selection = useStore((s) => s.selection);
  const dims = useStore((s) => s.dims);
  const st = useStore.getState();
  const byId = new Map<string, Issue[]>();
  for (const i of issues) byId.set(i.id, [...(byId.get(i.id) ?? []), i]);
  const entries = Object.entries(items).filter(([, it]) => FURNITURE_BY_ID[it.def]);
  const placed = entries.filter(([, it]) => it.placed);
  const groups = new Map<string, [string, ItemState][]>();
  for (const e of placed) {
    const r = roomOf(e[1].x, e[1].y);
    groups.set(r, [...(groups.get(r) ?? []), e]);
  }
  const stored = entries.filter(([, it]) => !it.placed);
  const row = ([uid, it]: [string, ItemState]) => {
    const def = FURNITURE_BY_ID[it.def];
    const iss = byId.get(uid);
    const d = dimsFor(def, dims, it);
    return (
      <li key={uid} className={`${selection.includes(uid) ? 'sel' : ''} ${it.placed ? '' : 'unplaced'}`} onClick={(e) => (e.shiftKey ? st.toggleSelect(uid) : st.select([uid]))}>
        <Thumb defId={def.id} size="s" />
        <span className="name">
          {def.name}
          <small>
            {fmtDims(d, def)} {def.owned ? '· mine' : ''}
          </small>
        </span>
        {iss && it.placed && <span className={`dot ${iss.some((i) => i.level === 'error') ? 'error' : 'warn'}`} title={iss.map((i) => i.text).join('\n')} />}
        {it.placed ? (
          <button className="mini" title={def.owned && uid === def.id ? 'Take out of the plan (stays in your inventory)' : 'Delete this copy'} onClick={(e) => { e.stopPropagation(); st.removeItems([uid]); }}>
            ✕
          </button>
        ) : (
          <button className="mini" title="Put it back in the plan" onClick={(e) => { e.stopPropagation(); st.setPlaced(uid, true); }}>
            ＋
          </button>
        )}
      </li>
    );
  };
  const order = APARTMENT.rooms.map((r) => r.name).concat('Elsewhere');
  return (
    <div className="inplan">
      {[...groups.entries()]
        .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
        .map(([room, list]) => (
          <Section key={room} id={`room:${room}`} title={room} extra={<span className="muted">{list.length}</span>}>
            <ul className="inventory">{list.map(row)}</ul>
          </Section>
        ))}
      {stored.length > 0 && (
        <Section id="room:stored" title="Not in this layout" extra={<span className="muted">{stored.length}</span>}>
          <ul className="inventory">{stored.map(row)}</ul>
        </Section>
      )}
    </div>
  );
}

export function Sidebar({ issues }: { issues: Issue[] }) {
  const [tab, setTab] = useState<'catalog' | 'plan'>('catalog');
  const items = useItems();
  const hidden = useStore((s) => !!s.collapsed['panel:left']);
  const n = Object.values(items).filter((i) => i.placed).length;
  if (hidden) return <PanelRail side="left" label="Catalog" onOpen={() => useStore.getState().toggleCollapsed('panel:left')} />;
  return (
    <aside className="sidebar">
      <div className="tabs">
        <button className={tab === 'catalog' ? 'on' : ''} onClick={() => setTab('catalog')}>Catalog</button>
        <button className={tab === 'plan' ? 'on' : ''} onClick={() => setTab('plan')}>
          In this layout <span className="pill">{n}</span>
        </button>
        <button className="collapse" title="Hide this panel" onClick={() => useStore.getState().toggleCollapsed('panel:left')}>«</button>
      </div>
      <div className="sidebar-body">{tab === 'catalog' ? <Catalog /> : <InPlan issues={issues} />}</div>
    </aside>
  );
}

// ── Status bar ───────────────────────────────────────────────────────────

export function StatusBar({ issues }: { issues: Issue[] }) {
  const [open, setOpen] = useState(false);
  const items = useItems();
  const showClearances = useStore((s) => s.showClearances);
  const showDecor = useStore((s) => s.showDecor);
  const st = useStore.getState();
  const unique = [...new Map(issues.map((i) => [i.text, i])).values()];
  const errors = unique.filter((i) => i.level === 'error').length;
  const warns = unique.length - errors;
  const placed = Object.values(items).filter((i) => i.placed);
  const ideas = placed.filter((i) => !FURNITURE_BY_ID[i.def]?.owned).length;
  return (
    <footer className="statusbar">
      <button className={`checks ${errors ? 'error' : warns ? 'warn' : 'ok'}`} onClick={() => setOpen(!open)}>
        {unique.length === 0 ? '✓ No problems' : `${errors ? `● ${errors} overlap${errors > 1 ? 's' : ''}` : ''}${errors && warns ? '  ' : ''}${warns ? `● ${warns} warning${warns > 1 ? 's' : ''}` : ''}`}
      </button>
      <span className="muted">
        {placed.length} pieces · {placed.length - ideas} mine{ideas ? ` · ${ideas} from catalog` : ''}
      </span>
      <span className="spacer" />
      <label className="check">
        <input type="checkbox" checked={showDecor} onChange={(e) => st.setShowDecor(e.target.checked)} /> Show styling (books, plants, pillows)
      </label>
      <label className="check">
        <input type="checkbox" checked={showClearances} onChange={(e) => st.setShowClearances(e.target.checked)} /> Distances
      </label>
      {open && (
        <div className="checks-pop" onMouseLeave={() => setOpen(false)}>
          {unique.length === 0 ? (
            <p className="ok">✓ Nothing overlaps, and all doors and drawers can open.</p>
          ) : (
            <ul className="issues">
              {unique.map((i) => (
                <li key={i.text} className={i.level} onClick={() => st.select([i.id])}>
                  {i.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </footer>
  );
}

// ── Inspector ─────────────────────────────────────────────────────────────

function NumField({ label, value, onCommit, step = 1, suffix = 'cm' }: { label: string; value: number; onCommit: (v: number) => void; step?: number; suffix?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="num">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={draft ?? String(Math.round(value * 10) / 10)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null && draft !== '' && !isNaN(+draft)) onCommit(+draft);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') setDraft(null);
          e.stopPropagation();
        }}
      />
      <em>{suffix}</em>
    </label>
  );
}

function SizeSlider({ label, value, range, onChange, onStart }: { label: string; value: number; range: [number, number]; onChange: (v: number) => void; onStart: () => void }) {
  return (
    <div className="slider">
      <span>{label}</span>
      <input type="range" min={range[0]} max={range[1]} step={1} value={value} onPointerDown={onStart} onChange={(e) => onChange(+e.target.value)} />
      <b>{value}</b>
    </div>
  );
}

export function Inspector() {
  const items = useItems();
  const selection = useStore((s) => s.selection);
  const dimsOverride = useStore((s) => s.dims);
  const showDecor = useStore((s) => s.showDecor);
  const st = useStore.getState();
  const [photo, setPhoto] = useState<string | null>(null);
  const hidden = useStore((s) => !!s.collapsed['panel:right']);
  const sel = selection.filter((id) => items[id]);
  if (hidden) return <PanelRail side="right" label={sel.length ? 'Inspector •' : 'Inspector'} onOpen={() => st.toggleCollapsed('panel:right')} />;
  const hide = (
    <button className="icon collapse-right" title="Hide this panel" onClick={() => st.toggleCollapsed('panel:right')}>
      »
    </button>
  );

  if (sel.length === 0) {
    return (
      <aside className="inspector empty">
        {hide}
        <h3>Nothing selected</h3>
        <p className="muted">Pick a piece in the plan, the 3D view or the list. Add new ones from the catalog.</p>
        <h4>Shortcuts</h4>
        <ul className="keys">
          <li><kbd>Drag</kbd> move (snaps; <kbd>Alt</kbd> = free)</li>
          <li><kbd>Shift</kbd>+click select several</li>
          <li><kbd>R</kbd> rotate 90° · <kbd>Q</kbd>/<kbd>E</kbd> 15°</li>
          <li><kbd>←↑→↓</kbd> nudge 1 cm (<kbd>Shift</kbd> 10)</li>
          <li><kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate</li>
          <li><kbd>S</kbd> styling on/off for the selection</li>
          <li><kbd>Del</kbd> remove from plan</li>
          <li><kbd>Ctrl</kbd>+<kbd>Z</kbd> undo · <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> redo</li>
          <li>Double-click the plan to walk from there</li>
          <li>Click a door (plan or 3D) to open/close it · double-click a curtain in 3D</li>
        </ul>
        <p className="muted small">Red = overlap, orange = in a door swing or blocking drawers. The dashed zone in front of a cabinet is the space its doors need. Everything is saved in this browser automatically.</p>
      </aside>
    );
  }

  if (sel.length > 1) {
    const anyDecor = sel.some((id) => FURNITURE_BY_ID[items[id].def].decor);
    const allOn = sel.every((id) => items[id].decor !== false);
    return (
      <aside className="inspector">
        {hide}
        <h3>{sel.length} pieces selected</h3>
        <div className="multi">
          {sel.map((id) => (
            <Thumb key={id} defId={items[id].def} size="s" />
          ))}
        </div>
        <div className="btnrow">
          <button onClick={() => st.rotate(sel, -90)}>⟲ 90°</button>
          <button onClick={() => st.rotate(sel, 90)}>⟳ 90°</button>
          <button onClick={() => st.duplicate(sel)}>Duplicate</button>
        </div>
        {anyDecor && (
          <label className="check">
            <input type="checkbox" checked={allOn} onChange={(e) => st.patchItems(Object.fromEntries(sel.map((id) => [id, { decor: e.target.checked }])), true)} /> Styled
          </label>
        )}
        <button className="danger" onClick={() => st.removeItems(sel)}>Remove from plan</button>
        <p className="muted">Drag any of them to move the whole group.</p>
      </aside>
    );
  }

  const id = sel[0];
  const it = items[id];
  const def = FURNITURE_BY_ID[it.def];
  const d = dimsFor(def, dimsOverride, it);
  const opts = optsFor(def, it);
  const overridden = def.resize ? !!it.size : !!dimsOverride[def.id];
  const setDim = (k: keyof Dims, v: number, history = true) => {
    const next = { ...d, [k]: Math.max(1, v) };
    if (def.round && !def.resize?.d && k === 'w') next.d = next.w;
    // scalable pieces: each copy has its own size; your own pieces: a correction of the measurement
    if (def.resize) st.patchItems({ [id]: { size: next } }, history);
    else st.setDims(def.id, next);
  };
  const decorOn = it.decor !== false;

  return (
    <aside className="inspector">
      {hide}
      <div className="hero">
        <Thumb defId={def.id} size="l" decor={decorOn && showDecor} opts={opts} dims={def.resize ? d : undefined} />
      </div>
      <h3>{def.name}</h3>
      <div className="tags">
        <span className={`tag ${def.owned ? 'mine' : 'idea'}`}>{def.owned ? 'My furniture' : 'Catalog idea'}</span>
        {def.owned && <span className={`badge ${def.status}`}>{def.status === 'confirmed' ? '✓ measured' : '≈ estimate'}</span>}
        {def.resize && <span className="tag">⇲ scalable</span>}
      </div>
      {def.product && <p className="product">{def.product}</p>}
      {def.photos.length > 0 && (
        <div className="photos">
          {def.photos.map((p) => (
            <img key={p} src={`${import.meta.env.BASE_URL}photos/${p}`} alt={p} onClick={() => setPhoto(p)} />
          ))}
        </div>
      )}
      {def.note && <p className="note">{def.note}</p>}

      {(def.decor || def.options || def.curtain) && (
      <Section id="insp:options" title="Options" level="h4">
      {def.decor && (
        <label className="toggle">
          <input type="checkbox" checked={decorOn} onChange={(e) => st.patchItems({ [id]: { decor: e.target.checked } }, true)} />
          <span className="switch" />
          <span>
            Styled <small className="muted">{decorHint(def)}</small>
          </span>
        </label>
      )}
      {def.options?.map((o) => (
        <div key={o.id} className="opt">
          <span>
            {o.label}
            {o.swatch && <em className="muted"> · {o.choices.find((c) => c.value === opts[o.id])?.label ?? ''}</em>}
          </span>
          {o.swatch ? (
            <div className="swatches">
              {o.choices.map((c) => (
                <button
                  key={c.value}
                  className={`sw ${opts[o.id] === c.value ? 'on' : ''}`}
                  style={{ background: c.value }}
                  title={c.label}
                  onClick={() => st.patchItems({ [id]: { opts: { ...it.opts, [o.id]: c.value } } }, true)}
                />
              ))}
            </div>
          ) : (
            <div className="seg small">
              {o.choices.map((c) => (
                <button key={c.value} className={opts[o.id] === c.value ? 'on' : ''} onClick={() => st.patchItems({ [id]: { opts: { ...it.opts, [o.id]: c.value } } }, true)}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {def.curtain && (
        <label className="toggle">
          <input type="checkbox" checked={!!it.open} onChange={(e) => st.patchItems({ [id]: { open: e.target.checked } }, true)} />
          <span className="switch" />
          <span>Open (pushed aside)</span>
        </label>
      )}
      </Section>
      )}

      <Section id="insp:size" title="Size" level="h4">
      {def.resize && (
        <div className="sliders">
          {(['w', 'd', 'h'] as const).map((k) =>
            def.resize![k] ? (
              <SizeSlider key={k} label={k === 'w' ? (def.round ? 'Diameter' : 'Width') : k === 'd' ? 'Depth' : 'Height'} value={d[k]} range={def.resize![k]!} onStart={st.checkpoint} onChange={(v) => setDim(k, v, false)} />
            ) : null,
          )}
        </div>
      )}
      <div className="grid3">
        <NumField label={def.round ? 'Diameter' : 'Width'} value={d.w} onCommit={(v) => setDim('w', v)} />
        {!(def.round && !def.resize?.d) && <NumField label="Depth" value={d.d} onCommit={(v) => setDim('d', v)} />}
        <NumField label="Height" value={d.h} onCommit={(v) => setDim('h', v)} />
      </div>
      {overridden && (
        <button className="link" onClick={() => (def.resize ? st.patchItems({ [id]: { size: undefined } }, true) : st.setDims(def.id, null))}>
          Reset to {fmtDims(def.dims, def)}
        </button>
      )}
      </Section>

      <Section id="insp:position" title="Position" level="h4">
      {!it.placed ? (
        <button className="primary" onClick={() => st.setPlaced(id, true)}>Put in the plan</button>
      ) : (
        <>
          <div className="grid3">
            <NumField label="X (from west)" value={it.x} onCommit={(v) => st.patchItems({ [id]: { x: v } }, true)} />
            <NumField label="Y (from window)" value={it.y} onCommit={(v) => st.patchItems({ [id]: { y: v } }, true)} />
            <NumField label="Rotation" value={it.rot} suffix="°" onCommit={(v) => st.patchItems({ [id]: { rot: v } }, true)} />
          </div>
          <div className="grid3">
            <NumField label="Height off floor" value={it.elev} onCommit={(v) => st.patchItems({ [id]: { elev: Math.max(0, v) } }, true)} />
          </div>
          <div className="btnrow">
            <button onClick={() => st.rotate([id], -90)}>⟲ 90°</button>
            <button onClick={() => st.rotate([id], -15)}>⟲ 15°</button>
            <button onClick={() => st.rotate([id], 15)}>⟳ 15°</button>
            <button onClick={() => st.rotate([id], 90)}>⟳ 90°</button>
          </div>
          <div className="btnrow">
            <button onClick={() => st.duplicate([id])}>Duplicate</button>
            <button className="danger-soft" onClick={() => st.removeItems([id])}>{def.owned && id === def.id ? 'Remove from plan' : 'Delete'}</button>
          </div>
        </>
      )}
      </Section>
      {photo && (
        <div className="lightbox" onClick={() => setPhoto(null)}>
          <img src={`${import.meta.env.BASE_URL}photos/${photo}`} alt={photo} />
        </div>
      )}
    </aside>
  );
}

function decorHint(def: FurnitureDef) {
  switch (def.category) {
    case 'seating':
      return def.id === 'sofa' ? 'cushions + throw' : 'cushion / throw';
    case 'beds':
      return 'pillows + duvet';
    case 'desks':
      return 'monitor, lamp, plant';
    case 'storage':
      return 'books, statues, plants';
    case 'tables':
      return 'vase, candles';
    default:
      return 'accessories';
  }
}

// ── 3D toolbar ───────────────────────────────────────────────────────────

const fmtHour = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function Toolbar3D() {
  const cam = useStore((s) => s.cam);
  const wallsCut = useStore((s) => s.wallsCut);
  const hour = useStore((s) => s.hour);
  const seated = useStore((s) => s.seated);
  const items = useItems();
  const st = useStore.getState();
  const curtains = Object.values(items).filter((it) => it.placed && FURNITURE_BY_ID[it.def]?.curtain);
  const allOpen = curtains.length > 0 && curtains.every((c) => c.open);
  return (
    <div className="toolbar3d">
      <div className="seg">
        <button className={cam === 'orbit' ? 'on' : ''} onClick={() => st.setCam('orbit')}>Overview</button>
        <button className={cam === 'walk' ? 'on' : ''} onClick={() => st.setCam('walk')}>Walk through</button>
      </div>
      {cam === 'orbit' ? (
        <label className="check">
          <input type="checkbox" checked={wallsCut} onChange={(e) => st.setWallsCut(e.target.checked)} /> Cut-away walls
        </label>
      ) : (
        <label className="check">
          <input type="checkbox" checked={seated} onChange={(e) => st.setSeated(e.target.checked)} /> Seated eye height (C)
        </label>
      )}
      {curtains.length > 0 && (
        <button className="curtains" onClick={() => st.setAllCurtains(!allOpen)} title="Open or close all curtains (or click one: double-click in the overview, click or E while walking)">
          {allOpen ? 'Close curtains' : 'Open curtains'}
        </button>
      )}
      <div className="time">
        <span>{fmtHour(hour)}</span>
        <input type="range" min={5} max={23.5} step={0.25} value={hour} onChange={(e) => st.setHour(+e.target.value)} title="Time of day, mid-April" />
        <button onClick={() => st.setHour(13)}>Day</button>
        <button onClick={() => st.setHour(20.4)}>Dusk</button>
        <button onClick={() => st.setHour(22.5)}>Night</button>
      </div>
    </div>
  );
}
