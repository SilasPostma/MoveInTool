import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { findIssues, placedItems } from './model/geometry';
import { PlanView } from './plan/PlanView';
import { useItems, useStore } from './store';
import { Scene3D } from './three/Scene3D';
import { applyRoom } from './model/apartment';
import { Inspector, Sidebar, StatusBar, Toolbar3D } from './ui/Panels';
import { Overlays, removeWithUndo } from './ui/Overlay';
import { TopBar } from './ui/TopBar';
import { LockBanner } from './ui/Publish';

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // only fields you type into keep the keys; checkboxes, toggles and sliders don't swallow shortcuts
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes((t as HTMLInputElement).type)));
      if (typing) return;
      if (document.querySelector('.scrim, .menu')) return; // a dialog or menu is open: its own keys only
      if (t?.tagName === 'INPUT' && (t as HTMLInputElement).type === 'range' && e.key.startsWith('Arrow')) return; // arrows move the slider
      if (document.pointerLockElement) return; // walking
      const s = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
        return;
      }
      const sel = s.selection.filter((id) => s.items()[id]?.placed);
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        s.duplicate(sel);
        return;
      }
      if (mod) return;
      if (e.key === 'Escape') s.select([]);
      if (!sel.length) return;
      const items = s.items();
      const step = e.shiftKey ? 10 : 1;
      const nudge = (dx: number, dy: number) => {
        e.preventDefault();
        s.patchItems(Object.fromEntries(sel.map((id) => [id, { x: items[id].x + dx, y: items[id].y + dy }])), true);
      };
      switch (e.key) {
        case 'r':
        case 'R':
          s.rotate(sel, e.shiftKey ? -90 : 90);
          break;
        case 'q':
        case 'Q':
          s.rotate(sel, -15);
          break;
        case 'e':
        case 'E':
          s.rotate(sel, 15);
          break;
        case 'ArrowLeft':
          nudge(-step, 0);
          break;
        case 'ArrowRight':
          nudge(step, 0);
          break;
        case 'ArrowUp':
          nudge(0, -step);
          break;
        case 'ArrowDown':
          nudge(0, step);
          break;
        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          removeWithUndo(sel);
          break;
        case 's':
        case 'S': {
          const on = !sel.every((id) => items[id].decor !== false);
          s.patchItems(Object.fromEntries(sel.map((id) => [id, { decor: on }])), true);
          break;
        }
      }
    };
    // capture phase: no element further down can swallow the shortcuts
    window.addEventListener('keydown', onKey, true);
    // clicking the plan or the 3D view gives the keyboard back to the shortcuts (a focused dropdown,
    // search box or number field would otherwise keep it)
    const release = (e: PointerEvent) => {
      const a = document.activeElement as HTMLElement | null;
      if (a && a !== document.body && (e.target as HTMLElement)?.closest?.('.plan, .scene3d')) a.blur();
    };
    window.addEventListener('pointerdown', release, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', release, true);
    };
  }, []);
}

/** Keeps the plan usable if the 3D view fails (e.g. WebGL not available or the GPU context is lost). */
class Guard3D extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    if (this.state.error)
      return (
        <div className="error3d">
          <p>The 3D view stopped working: {this.state.error}</p>
          <button onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      );
    return this.props.children;
  }
}

/** The bar between the plan and the 3D view: drag it to share the space differently, double-click to even it out. */
function Splitter({ stage }: { stage: React.RefObject<HTMLDivElement | null> }) {
  const st = useStore.getState();
  return (
    <div
      className="splitter"
      role="separator"
      aria-orientation="vertical"
      title="Drag to resize · double-click to reset"
      onDoubleClick={() => st.setSplit(50)}
      onPointerDown={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        el.classList.add('on');
        const move = (ev: PointerEvent) => {
          const r = stage.current?.getBoundingClientRect();
          if (r) st.setSplit(Math.min(85, Math.max(15, ((ev.clientX - r.left) / r.width) * 100)));
        };
        const up = () => {
          el.classList.remove('on');
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      }}
    />
  );
}

export function App() {
  useShortcuts();
  const items = useItems();
  const dims = useStore((s) => s.dims);
  const view = useStore((s) => s.view);
  const split = useStore((s) => s.split);
  // the active variant decides the walls and windows; set them before anything below draws them
  const room = useStore((s) => s.layouts[s.activeId].room ?? 'standard');
  applyRoom(room);
  const stage = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const issues = useMemo(() => findIssues(placedItems(items, dims)), [items, dims, room]);

  return (
    <div className="app">
      <TopBar />
      <LockBanner />
      {/* the room version changes the walls and windows: build everything that depends on them anew */}
      <div className="main" key={room}>
        <Sidebar issues={issues} />
        <div className={`stage view-${view}`} ref={stage} style={{ '--split': `${split}%` } as React.CSSProperties}>
          {view !== '3d' && <PlanView issues={issues} />}
          {view === 'split' && <Splitter stage={stage} />}
          {view !== 'plan' && (
            <div className="pane3d">
              <Guard3D>
                <Scene3D />
              </Guard3D>
              <Toolbar3D />
            </div>
          )}
        </div>
        <Inspector />
      </div>
      <StatusBar issues={issues} />
      <Overlays />
    </div>
  );
}
