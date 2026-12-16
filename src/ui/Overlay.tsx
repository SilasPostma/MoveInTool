import { useEffect, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { FURNITURE_BY_ID } from '../model/furniture';
import { refuseEdit } from '../cloud/account';
import { useStore } from '../store';

// In-app replacements for prompt / confirm / alert: a modal dialog and toasts (with an Undo button
// where an action can be taken back), so nothing pops up as a browser window.

type Toast = { id: number; text: string; tone?: 'error'; action?: { label: string; run: () => void } };
type Dialog = { title: string; body: (close: () => void) => ReactNode; width?: number };

const useUi = create<{ dialog: Dialog | null; toasts: Toast[] }>(() => ({ dialog: null, toasts: [] }));

let toastId = 0;
export function toast(text: string, opts: { action?: Toast['action']; tone?: 'error'; ms?: number } = {}) {
  const id = ++toastId;
  useUi.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone: opts.tone, action: opts.action }] }));
  setTimeout(() => dismissToast(id), opts.ms ?? (opts.action ? 6000 : 3500));
}
const dismissToast = (id: number) => useUi.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

/** A toast whose button undoes the edit that was just made (the edit must have made one history step). */
export function toastUndo(text: string) {
  toast(text, { action: { label: 'Undo', run: () => useStore.getState().undo() } });
}

export const openDialog = (d: Dialog) => useUi.setState({ dialog: d });
export const closeDialog = () => useUi.setState({ dialog: null });

/** Ask for a single line of text (in place of window.prompt). */
export function askText(title: string, opts: { label?: string; value?: string; confirm?: string; onSubmit: (v: string) => void }) {
  openDialog({
    title,
    body: (close) => <TextForm {...opts} close={close} />,
  });
}

function TextForm({ label, value = '', confirm = 'Save', onSubmit, close }: { label?: string; value?: string; confirm?: string; onSubmit: (v: string) => void; close: () => void }) {
  const [v, setV] = useState(value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        onSubmit(v.trim());
        close();
      }}
    >
      <label className="field">
        {label && <span>{label}</span>}
        <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onFocus={(e) => e.target.select()} />
      </label>
      <div className="dialog-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={!v.trim()}>{confirm}</button>
      </div>
    </form>
  );
}

/** Remove pieces from the plan, with a toast to take it back. */
export function removeWithUndo(ids: string[]) {
  if (!ids.length || refuseEdit(useStore.getState().activeId)) return;
  const s = useStore.getState();
  const items = s.items();
  const name = ids.length === 1 ? FURNITURE_BY_ID[items[ids[0]]?.def]?.name ?? 'Piece' : `${ids.length} pieces`;
  s.removeItems(ids);
  toastUndo(`${name} removed`);
}

export function Overlays() {
  const dialog = useUi((s) => s.dialog);
  const toasts = useUi((s) => s.toasts);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeDialog();
      }
    };
    window.addEventListener('keydown', onKey, true);
    // focus the first field (or button) so the keyboard works straight away
    requestAnimationFrame(() => {
      if (box.current && !box.current.contains(document.activeElement)) box.current.querySelector<HTMLElement>('input, button.primary, button')?.focus();
    });
    return () => window.removeEventListener('keydown', onKey, true);
  }, [dialog]);

  return (
    <>
      {dialog && (
        <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && closeDialog()}>
          <div className="dialog" role="dialog" aria-modal="true" aria-label={dialog.title} ref={box} style={dialog.width ? { width: dialog.width } : undefined}>
            <h2>{dialog.title}</h2>
            {dialog.body(closeDialog)}
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone ?? ''}`}>
            <span>{t.text}</span>
            {t.action && (
              <button
                onClick={() => {
                  t.action!.run();
                  dismissToast(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button className="x" title="Dismiss" onClick={() => dismissToast(t.id)}>✕</button>
          </div>
        ))}
      </div>
    </>
  );
}

/** A popover menu anchored under its trigger; closes on outside click or Escape. */
export function Menu({ trigger, children, className = '', align = 'left' }: { trigger: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; className?: string; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  return (
    <div className={`menu-wrap ${className}`} ref={ref}>
      {trigger(open, () => setOpen(!open))}
      {open && <div className={`menu menu-${align}`}>{children(() => setOpen(false))}</div>}
    </div>
  );
}
