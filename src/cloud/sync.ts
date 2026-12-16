import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import { defaultLayouts } from '../model/defaultLayout';
import type { Dims, Layout } from '../model/types';
import { complete, useStore } from '../store';
import { useCloud } from './account';
import { firebaseConfig, USERNAME_DOMAIN } from './config';
import { merge, type Entries } from './merge';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/** One document per layout (so two people can edit different layouts), plus one for corrected sizes. */
const COLLECTION = 'designs';
const DIMS = '_dims';
const BASE_KEY = 'moveintool-sync';
const PUSH_DELAY = 800;

/** JSON with sorted keys, so equal data always gives equal strings. */
const stable = (v: unknown): string =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

const encodeLayout = (l: Layout) => stable({ name: l.name, items: l.items });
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

const loadBase = (): Entries => JSON.parse(localStorage.getItem(BASE_KEY) ?? '{}');
const saveBase = (base: Entries) => localStorage.setItem(BASE_KEY, JSON.stringify(base));

/** Show the merged result in the app. Undo history is cleared so undo can't revert someone else's work. */
function apply(entries: Entries, conflicts: string[]) {
  const s = useStore.getState();
  const before = localEntries();
  const layouts: Record<string, Layout> = {};
  const ids = [...Object.keys(s.layouts), ...Object.keys(entries).filter((id) => !s.layouts[id]).sort()];
  for (const id of ids) if (id !== DIMS && entries[id] !== undefined) layouts[id] = before[id] === entries[id] ? s.layouts[id] : decodeLayout(id, entries[id]);
  for (const id of conflicts) {
    if (id === DIMS) continue;
    const copy = `${id}-local${Date.now().toString(36)}`;
    layouts[copy] = { ...s.layouts[id], id: copy, name: `${s.layouts[id].name} (this browser)` };
  }
  if (!Object.keys(layouts).length) return; // the app always needs one layout
  const dims: Record<string, Dims> = entries[DIMS] ? JSON.parse(entries[DIMS]) : s.dims;
  const changed = conflicts.length > 0 || Object.keys({ ...before, ...entries }).some((id) => before[id] !== entries[id]);
  if (!changed) return;
  const activeId = layouts[s.activeId] ? s.activeId : Object.keys(layouts)[0];
  useStore.setState({ layouts, dims, activeId, selection: s.selection.filter((id) => layouts[activeId].items[id]), past: [], future: [] });
}

let stop: (() => void) | null = null;

function start() {
  let remote: Entries | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active = true;

  const fail = (e: Error) => useCloud.setState({ status: 'error', error: e.message });

  const push = (changes: Record<string, string | null>) => {
    const ids = Object.keys(changes);
    if (!ids.length) return void useCloud.setState({ status: 'synced', error: null });
    useCloud.setState({ status: 'saving' });
    Promise.all(
      ids.map(async (id) => {
        const value = changes[id];
        const ref = doc(db, COLLECTION, id);
        await (value === null ? deleteDoc(ref) : setDoc(ref, { value }));
        const base = loadBase();
        if (value === null) delete base[id];
        else base[id] = value;
        saveBase(base);
      }),
    ).then(() => active && useCloud.setState({ status: 'synced', error: null }), fail);
  };

  const sync = (first: boolean) => {
    if (!remote) return;
    const m = merge(localEntries(), remote, loadBase(), first, disposable);
    saveBase(m.base);
    apply(m.local, m.conflicts);
    // conflict copies are new layouts, so send them along too
    const now = localEntries();
    for (const id of Object.keys(now)) if (!(id in m.local)) m.push[id] = now[id];
    for (const [id, v] of Object.entries(m.push)) {
      if (v !== null) remote[id] = v;
      else delete remote[id];
    }
    push(m.push);
  };

  let first = true;
  const unsubRemote = onSnapshot(
    collection(db, COLLECTION),
    { includeMetadataChanges: true },
    (snap) => {
      // only act on what the server has confirmed: a cached or half-written view would look like deletions
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      clearTimeout(timer);
      remote = Object.fromEntries(snap.docs.map((d) => [d.id, d.id === DIMS ? stable(JSON.parse(d.data().value)) : encodeLayout(decodeLayout(d.id, d.data().value))]));
      sync(first);
      first = false;
    },
    fail,
  );
  const unsubLocal = useStore.subscribe((s, prev) => {
    if (s.layouts === prev.layouts && s.dims === prev.dims) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync(false), PUSH_DELAY);
  });

  stop = () => {
    active = false;
    clearTimeout(timer);
    unsubRemote();
    unsubLocal();
    stop = null;
  };
}

onAuthStateChanged(auth, (user) => {
  stop?.();
  useCloud.setState({ user: user?.email?.replace(`@${USERNAME_DOMAIN}`, '') ?? null, status: user ? 'connecting' : 'off', error: null });
  if (user) start();
});

export async function login(username: string, password: string) {
  const name = username.trim();
  await signInWithEmailAndPassword(auth, name.includes('@') ? name : `${name}@${USERNAME_DOMAIN}`, password);
}

export const logout = () => signOut(auth);
