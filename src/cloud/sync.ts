import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import { defaultLayouts } from '../model/defaultLayout';
import type { Dims, Layout } from '../model/types';
import { complete, useStore } from '../store';
import { lockedBy, useCloud, type Published } from './account';
import { firebaseConfig, USERNAME_DOMAIN } from './config';
import { encodeLayout, stable } from './encode';
import { pull, type Entries } from './merge';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/** One document per published design, plus one for corrected sizes. */
const COLLECTION = 'designs';
const DIMS = '_dims';
const BASE_KEY = 'moveintool-sync';

const decodeLayout = (id: string, value: string): Layout => complete({ id, ...(JSON.parse(value) as Omit<Layout, 'id'>) });

function localEntries(): Entries {
  const s = useStore.getState();
  const out: Entries = { [DIMS]: stable(s.dims) };
  for (const [id, l] of Object.entries(s.layouts)) out[id] = encodeLayout(l);
  return out;
}

/** The untouched starting layouts every new browser has. */
const pristine = Object.fromEntries(Object.entries(defaultLayouts()).map(([id, l]) => [id, encodeLayout(complete(l))]));
const disposable = (id: string, value: string) => id === DIMS || value === pristine[id];

/** Brought up to date like the layouts themselves, so a new piece in the inventory doesn't look like an edit. */
const loadBase = (): Entries =>
  Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(BASE_KEY) ?? '{}') as Entries).map(([id, v]) => [id, id === DIMS ? v : encodeLayout(decodeLayout(id, v))]));
const saveBase = (base: Entries) => localStorage.setItem(BASE_KEY, JSON.stringify(base));
const setBase = (id: string, value: string | null) => {
  const base = loadBase();
  if (value === null) delete base[id];
  else base[id] = value;
  saveBase(base);
};

/** Show the result in the app. Undo history is cleared so undo can't bring back an older publication. */
function apply(entries: Entries) {
  const s = useStore.getState();
  const before = localEntries();
  if (!Object.keys({ ...before, ...entries }).some((id) => before[id] !== entries[id])) return;
  const layouts: Record<string, Layout> = {};
  const ids = [...Object.keys(s.layouts), ...Object.keys(entries).filter((id) => !s.layouts[id]).sort()];
  for (const id of ids) if (id !== DIMS && entries[id] !== undefined) layouts[id] = before[id] === entries[id] ? s.layouts[id] : decodeLayout(id, entries[id]);
  if (!Object.keys(layouts).length) return; // the app always needs one layout
  const dims: Record<string, Dims> = entries[DIMS] ? JSON.parse(entries[DIMS]) : s.dims;
  const activeId = layouts[s.activeId] ? s.activeId : Object.keys(layouts)[0];
  useStore.setState({ layouts, dims, activeId, selection: s.selection.filter((id) => layouts[activeId].items[id]), past: [], future: [] });
}

/**
 * Before showing someone else's published variant: if this browser has its own changes to it,
 * keep them as a separate variant of yours.
 */
function setAside(local: Entries, remote: Entries, base: Entries, owners: Record<string, string | undefined>) {
  const uid = useCloud.getState().uid;
  for (const [id, value] of Object.entries(local)) {
    if (!owners[id] || owners[id] === uid || value === remote[id] || value === base[id] || disposable(id, value)) continue;
    const s = useStore.getState();
    const copy = `${id}-mine${Date.now().toString(36)}`;
    const layout = { ...s.layouts[id], id: copy, name: `${s.layouts[id].name} (my copy)` };
    useStore.setState({ layouts: { ...s.layouts, [copy]: layout }, activeId: s.activeId === id ? copy : s.activeId });
    local[copy] = encodeLayout(layout);
    local[id] = remote[id];
  }
}

let stop: (() => void) | null = null;

function start() {
  const unsubscribe = onSnapshot(
    collection(db, COLLECTION),
    { includeMetadataChanges: true },
    (snap) => {
      // only act on what the server has confirmed: a cached or half-written view would look like deletions
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const remote: Entries = {};
      const meta: Record<string, { author?: string; owner?: string; updatedAt?: number }> = {};
      for (const d of snap.docs) {
        const { value, author, owner, updatedAt } = d.data();
        remote[d.id] = d.id === DIMS ? stable(JSON.parse(value)) : encodeLayout(decodeLayout(d.id, value));
        meta[d.id] = { author, owner, updatedAt };
      }
      const local = localEntries();
      const base = loadBase();
      setAside(local, remote, base, Object.fromEntries(Object.entries(meta).map(([id, m]) => [id, m.owner])));
      const result = pull(local, remote, base, disposable);
      saveBase(result.base);
      apply(result.local);
      const published: Record<string, Published> = {};
      for (const [id, value] of Object.entries(remote))
        if (id !== DIMS) published[id] = { value, owner: meta[id].owner ?? null, author: meta[id].author ?? null, updatedAt: meta[id].updatedAt ?? null, newer: result.base[id] !== value };
      useCloud.setState({ published, error: null });
    },
    (e) => useCloud.setState({ error: e.message }),
  );
  stop = () => {
    unsubscribe();
    stop = null;
  };
}

onAuthStateChanged(auth, (user) => {
  stop?.();
  useCloud.setState({ ready: true, uid: user?.uid ?? null, user: user?.email?.replace(`@${USERNAME_DOMAIN}`, '') ?? null, published: null, error: null });
  if (user) start();
});

/** Make this browser's version of a design the shared one. */
export async function publish(id: string) {
  if (lockedBy(id)) throw new Error('This variant belongs to someone else.');
  const s = useStore.getState();
  const value = encodeLayout(s.layouts[id]);
  const dims = stable(s.dims);
  const meta = { author: useCloud.getState().user, updatedAt: Date.now() };
  // set the base first: the confirming snapshot can arrive before the write promise resolves
  const previous = loadBase();
  setBase(id, value);
  setBase(DIMS, dims);
  try {
    await Promise.all([setDoc(doc(db, COLLECTION, id), { value, owner: useCloud.getState().uid, ...meta }), setDoc(doc(db, COLLECTION, DIMS), { value: dims, ...meta })]);
  } catch (e) {
    saveBase(previous);
    throw e;
  }
}

/** Take a design away from everyone. */
export async function unpublish(id: string) {
  await deleteDoc(doc(db, COLLECTION, id));
  setBase(id, null);
}

/** Throw away local changes and show the published version again. */
export function revert(id: string) {
  const published = useCloud.getState().published?.[id];
  if (!published) return;
  const s = useStore.getState();
  s.checkpoint();
  useStore.setState((st) => ({ layouts: { ...st.layouts, [id]: decodeLayout(id, published.value) }, selection: [] }));
  setBase(id, published.value);
  useCloud.setState((c) => ({ published: { ...c.published, [id]: { ...published, newer: false } } }));
}

export async function login(username: string, password: string) {
  const name = username.trim();
  await signInWithEmailAndPassword(auth, name.includes('@') ? name : `${name}@${USERNAME_DOMAIN}`, password);
}

export const logout = () => signOut(auth);
