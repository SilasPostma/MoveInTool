import { useRef, useState } from 'react';
import { useStore } from '../store';
import { Account, NameTag } from './Account';
import { Menu, openDialog, toast, toastUndo } from './Overlay';
import { NotesButton, PublishButton, deleteVariant, duplicateVariant, useVariantInfo } from './Publish';
import { loadSync, lockedBy, useCloud } from '../cloud/account';

type Source = 'copy' | 'start' | 'empty';

const placedCount = (id: string) => Object.values(useStore.getState().layouts[id].items).filter((i) => i.placed).length;

/** Dialog for a new variant: a name and what it starts from (a copy, the starting arrangement or an empty room). */
export function newVariantDialog(from: Source = 'copy') {
  openDialog({ title: 'New variant', width: 440, body: (close) => <NewVariantForm initial={from} close={close} /> });
}

function NewVariantForm({ initial, close }: { initial: Source; close: () => void }) {
  const s = useStore.getState();
  const current = s.layouts[s.activeId].name;
  const n = Object.keys(s.layouts).length + 1;
  const [from, setFrom] = useState<Source>(initial);
  const [name, setName] = useState(`Variant ${n}`);
  const choices: { id: Source; icon: string; title: string; text: string }[] = [
    { id: 'copy', icon: '⧉', title: `Copy of “${current}”`, text: 'Everything where it is now, to try changes on.' },
    { id: 'start', icon: '⌂', title: 'Starting arrangement', text: 'Your furniture in its default spots.' },
    { id: 'empty', icon: '▢', title: 'Empty room', text: 'Nothing placed. Your furniture waits in the “In this layout” list.' },
  ];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        useStore.getState().newLayout(name.trim(), from);
        close();
        toast(`Created “${name.trim()}”`);
      }}
    >
      <label className="field">
        <span>Name</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
      </label>
      <div className="field">
        <span>Start from</span>
        <div className="choices">
          {choices.map((c) => (
            <label key={c.id} className={`choice ${from === c.id ? 'on' : ''}`}>
              <input type="radio" name="from" checked={from === c.id} onChange={() => setFrom(c.id)} />
              <span className="choice-icon">{c.icon}</span>
              <span>
                <b>{c.title}</b>
                <small>{c.text}</small>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="dialog-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={!name.trim()}>Create variant</button>
      </div>
    </form>
  );
}

function VariantRow({ id, active, close }: { id: string; active: boolean; close: () => void }) {
  const layout = useStore((s) => s.layouts[id]);
  const many = useStore((s) => Object.keys(s.layouts).length > 1);
  const [editing, setEditing] = useState(false);
  const st = useStore.getState();
  const { label, author } = useVariantInfo(id);
  const locked = useCloud((s) => !!lockedBy(id, s));
  const commit = (v: string) => {
    setEditing(false);
    if (v.trim() && v.trim() !== layout.name) st.renameLayout(v.trim(), id);
  };
  return (
    <div
      className={`variant-row ${active ? 'on' : ''}`}
      onClick={() => {
        if (editing) return;
        st.switchLayout(id);
        close();
      }}
    >
      <span className="tick">{active ? '✓' : ''}</span>
      {editing ? (
        <input
          className="inline-edit"
          autoFocus
          defaultValue={layout.name}
          onFocus={(e) => e.target.select()}
          onClick={(e) => e.stopPropagation()}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <span className="vname" title="Double-click to rename" onDoubleClick={(e) => { e.stopPropagation(); if (!locked) setEditing(true); }}>
          {layout.name}
          <small>
            {placedCount(id)} pieces{label && ` · ${label}`}
            {author && <NameTag user={author} />}
          </small>
          {layout.note && <small className="vnote">{layout.note}</small>}
        </span>
      )}
      <span className="row-actions" onClick={(e) => e.stopPropagation()}>
        <button className="mini" title="Rename" disabled={locked} onClick={() => setEditing(true)}>✎</button>
        <button
          className="mini"
          title="Duplicate"
          onClick={() => {
            close();
            duplicateVariant(id);
          }}
        >
          ⧉
        </button>
        <button
          className="mini danger-soft"
          title={locked ? 'Only the owner can delete this' : many ? 'Delete' : 'The last variant can’t be deleted'}
          disabled={!many || locked}
          onClick={() => {
            close();
            deleteVariant(id);
          }}
        >
          🗑
        </button>
      </span>
    </div>
  );
}

function VariantMenu() {
  const ids = useStore((s) => Object.keys(s.layouts).join('|'));
  const activeId = useStore((s) => s.activeId);
  const name = useStore((s) => s.layouts[s.activeId].name);
  const { label, author } = useVariantInfo(activeId);
  return (
    <Menu
      className="variants"
      trigger={(open, toggle) => (
        <button className={`variant-trigger ${open ? 'on' : ''}`} onClick={toggle} title="Switch, rename or add layout variants">
          <span className="vt-label">Variant</span>
          <b>{name}</b>
          {author && <NameTag user={author} />}
          {label && <span className="vt-author">{label}</span>}
          <span className="caret">▾</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="menu-label">Layout variants</div>
          <div className="variant-list">
            {ids.split('|').map((id) => (
              <VariantRow key={id} id={id} active={id === activeId} close={close} />
            ))}
          </div>
          <div className="menu-sep" />
          <button className="menu-item" onClick={() => { close(); newVariantDialog('copy'); }}>
            <span className="mi-icon">＋</span> New variant…
          </button>
        </>
      )}
    </Menu>
  );
}

export function TopBar() {
  const view = useStore((s) => s.view);
  const activeId = useStore((s) => s.activeId);
  const locked = useCloud((s) => !!lockedBy(activeId, s));
  const user = useCloud((s) => s.user);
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

  const downloadModel = async (cut: boolean) => {
    const cur = useStore.getState();
    const name = cur.layouts[cur.activeId].name;
    toast('Building the 3D model…');
    try {
      const { exportGlb } = await import('../three/exportGlb');
      const file = name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'variant';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await exportGlb(cut)], { type: 'model/gltf-binary' }));
      a.download = `${file}${cut ? '-dollhouse' : ''}.glb`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error(e);
      toast('Could not export the 3D model', { tone: 'error', ms: 6000 });
    }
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

      <VariantMenu />

      <div className="group">
        <NotesButton />
      </div>

      <PublishButton />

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

      <Account />

      <Menu
        align="right"
        trigger={(open, toggle) => (
          <button className={`icon more ${open ? 'on' : ''}`} onClick={toggle} title="More: export, import, reset">
            ⋯
          </button>
        )}
      >
        {(close) => (
          <>
            <button className="menu-item" onClick={() => { close(); download(); }}>
              <span className="mi-icon">⤓</span> Export all variants
              <small>Save a JSON backup</small>
            </button>
            <button className="menu-item" onClick={() => { close(); fileRef.current?.click(); }}>
              <span className="mi-icon">⤒</span> Import…
              <small>Replace all variants from a backup</small>
            </button>
            <div className="menu-sep" />
            <button className="menu-item" onClick={() => { close(); downloadModel(false); }}>
              <span className="mi-icon">◈</span> 3D model of this variant
              <small>GLB file, full rooms with ceiling</small>
            </button>
            <button className="menu-item" onClick={() => { close(); downloadModel(true); }}>
              <span className="mi-icon">⌂</span> Dollhouse model
              <small>GLB file, low walls, no ceiling</small>
            </button>
            <div className="menu-sep" />
            <button
              className="menu-item danger-soft"
              disabled={locked}
              onClick={() => {
                close();
                st.resetLayout();
                toastUndo('Variant reset to the starting arrangement');
              }}
            >
              <span className="mi-icon">↺</span> Reset this variant
              <small>Back to the starting arrangement</small>
            </button>
            {user && (
              <>
                <div className="menu-sep" />
                <button className="menu-item" onClick={async () => { close(); (await loadSync()).logout(); }}>
                  <span className="mi-icon">⏻</span> Sign out
                  <small>Signed in as {user}</small>
                </button>
              </>
            )}
          </>
        )}
      </Menu>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          const err = st.importData(await f.text());
          if (err) toast(err, { tone: 'error', ms: 6000 });
          else toastUndo(`Imported ${Object.keys(useStore.getState().layouts).length} variants`);
        }}
      />
    </header>
  );
}
