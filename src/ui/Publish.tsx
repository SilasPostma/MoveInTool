import { useEffect, useRef, useState } from 'react';
import { loadSync, lockedBy, personName, useCloud } from '../cloud/account';
import { encodeLayout } from '../cloud/encode';
import { useStore } from '../store';
import { openDialog, toast, toastUndo } from './Overlay';

/** Who published a variant and whether this browser's version differs from it. */
export function useVariantInfo(id: string) {
  const layout = useStore((s) => s.layouts[id]);
  const published = useCloud((s) => s.published?.[id]);
  const signedIn = useCloud((s) => !!s.user);
  const loaded = useCloud((s) => !!s.published);
  const changed = !!published && !!layout && published.value !== encodeLayout(layout);
  let label = '';
  if (signedIn && loaded) {
    if (!published) label = 'not published';
    else {
      if (changed) label = published.newer ? 'newer version published' : 'unpublished changes';
    }
  }
  return { layout, published, changed, signedIn, loaded, label, author: signedIn && loaded && published ? published.author : undefined };
}

const failed = (what: string) => (e: unknown) => {
  console.error(e);
  toast(`Could not ${what}: ${(e as Error).message}`, { tone: 'error', ms: 6000 });
};

function doPublish(id: string) {
  const name = useStore.getState().layouts[id].name;
  loadSync()
    .then((m) => m.publish(id))
    .then(() => toast(`Published “${name}”`), failed('publish'));
}

/** A confirmation that only goes through after ticking the box. */
function TickForm({ text, tick, confirm, close, onConfirm }: { text: string; tick: string; confirm: string; close: () => void; onConfirm: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        onConfirm();
        close();
      }}
    >
      <p>{text}</p>
      <label className="confirm-tick">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <span>{tick}</span>
      </label>
      <div className="dialog-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={!ok}>{confirm}</button>
      </div>
    </form>
  );
}

export function PublishButton() {
  const id = useStore((s) => s.activeId);
  const { layout, published, changed, signedIn, loaded } = useVariantInfo(id);
  const locked = useCloud((s) => lockedBy(id, s));
  if (!signedIn || locked) return null;

  const onClick = () => {
    if (!published) return doPublish(id);
    openDialog({
      title: 'Overwrite published design?',
      body: (close) => (
        <TickForm
          text={`“${layout.name}” is already published by ${personName(published.author)}${published.newer ? ', and a newer version was published than the one you started from' : ''}. Publishing replaces it for everyone.`}
          tick="Yes, overwrite the published design"
          confirm="Overwrite"
          close={close}
          onConfirm={() => doPublish(id)}
        />
      ),
    });
  };

  return (
    <div className="group">
      <button className="primary" onClick={onClick} disabled={!loaded || (!!published && !changed)} title="Share this variant with everyone who can sign in">
        {published && !changed ? '✓ Published' : 'Publish'}
      </button>
      {changed && (
        <button
          title="Discard your changes and show the published version"
          onClick={() =>
            loadSync()
              .then((m) => m.revert(id))
              .then(() => toastUndo('Back to the published version'), failed('load the published version'))
          }
        >
          Revert
        </button>
      )}
    </div>
  );
}

/** Delete a variant; a published one is removed for everyone, so that needs a tick. */
export function deleteVariant(id: string) {
  const name = useStore.getState().layouts[id].name;
  const published = useCloud.getState().published?.[id];
  if (!published) {
    useStore.getState().deleteLayout(id);
    toastUndo(`Deleted “${name}”`);
    return;
  }
  openDialog({
    title: 'Delete published design?',
    body: (close) => (
      <TickForm
        text={`“${name}” is published by ${personName(published.author)}. Deleting it removes it for everyone.`}
        tick="Yes, delete it for everyone"
        confirm="Delete"
        close={close}
        onConfirm={() => {
          // remove it here first: the confirmation from the server can arrive before the promise resolves
          useStore.getState().deleteLayout(id);
          loadSync()
            .then((m) => m.unpublish(id))
            .then(() => toast(`Deleted “${name}”`), failed('delete'));
        }}
      />
    ),
  });
}

function NoteForm({ id, close }: { id: string; close: () => void }) {
  const [text, setText] = useState(useStore.getState().layouts[id].note ?? '');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        useStore.getState().setNote(id, text.trim());
        close();
      }}
    >
      <label className="field">
        <textarea autoFocus readOnly={!!lockedBy(id)} rows={7} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ideas, open questions, things to measure…" />
        <span>{lockedBy(id) ? 'Only the owner can change these notes. Duplicate the variant to add your own.' : 'Notes are shared when you publish the variant.'}</span>
      </label>
      <div className="dialog-actions">
        <button type="button" onClick={close}>Cancel</button>
        {!lockedBy(id) && <button type="submit" className="primary">Save notes</button>}
      </div>
    </form>
  );
}

export function NotesButton() {
  const id = useStore((s) => s.activeId);
  const note = useStore((s) => s.layouts[s.activeId].note);
  return (
    <button title={note || 'Write notes for this variant'} onClick={() => openDialog({ title: `Notes for “${useStore.getState().layouts[id].name}”`, width: 440, body: (close) => <NoteForm id={id} close={close} /> })}>
      📝 Notes{note ? ' •' : ''}
    </button>
  );
}

/** Make your own copy of a variant, notes included, and switch to it. */
export function duplicateVariant(id: string) {
  const st = useStore.getState();
  const { name, note } = st.layouts[id];
  st.switchLayout(id);
  st.newLayout(`${name} (copy)`, 'copy');
  if (note) useStore.getState().setNote(useStore.getState().activeId, note);
  toast(`Duplicated “${name}”`);
}

/** Shown while looking at someone else's variant; also explains a refused edit. */
export function LockBanner() {
  const id = useStore((s) => s.activeId);
  const owner = useCloud((s) => lockedBy(id, s));
  const refused = useCloud((s) => s.refused);
  const last = useRef(0);
  useEffect(() => {
    if (!refused || Date.now() - last.current < 3000) return;
    last.current = Date.now();
    toast('View only: duplicate this variant to change it');
  }, [refused]);
  if (!owner) return null;
  return (
    <div className="lock-banner">
      <span>🔒 This is {owner}’s variant. You can look, but not change it.</span>
      <button className="primary" onClick={() => duplicateVariant(id)}>Duplicate to edit</button>
    </div>
  );
}
