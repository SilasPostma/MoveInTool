import { create } from 'zustand';
import { cloudEnabled } from './config';

/** A design as it is published: the serialized layout and who published it. */
export type Published = { value: string; /** user id of who owns it; only they can change it */ owner: string | null; author: string | null; updatedAt: number | null; /** the last publication this browser had is older */ newer: boolean };

type Cloud = {
  /** false until we know whether someone is signed in */
  ready: boolean;
  user: string | null;
  uid: string | null;
  /** counts refused edits, so the UI can say why nothing happened */
  refused: number;
  /** null until the published designs have arrived */
  published: Record<string, Published> | null;
  error: string | null;
};

export const useCloud = create<Cloud>(() => ({ ready: false, user: null, uid: null, refused: 0, published: null, error: null }));

/** The name of the other user a variant belongs to, or null if you may edit it. */
export function lockedBy(id: string, state: Cloud = useCloud.getState()): string | null {
  const p = state.published?.[id];
  return p?.owner && p.owner !== state.uid ? (p.author ? personName(p.author) : 'someone else') : null;
}

/** True (and remembered) if the variant may not be edited. */
export function refuseEdit(id: string) {
  if (!lockedBy(id)) return false;
  useCloud.setState((s) => ({ refused: s.refused + 1 }));
  return true;
}

/** Firebase is only downloaded when it is configured. */
export const loadSync = () => import('./sync');
if (cloudEnabled) loadSync().catch((e) => useCloud.setState({ ready: true, error: e.message }));

/** A first name for a user: "jane.doe@mail.com" → "Jane". */
export function personName(user: string | null | undefined): string {
  if (!user) return 'unknown';
  const local = user.split('@')[0];
  const first = local.split(/[._+\-\d]/).find(Boolean) ?? local;
  return first.charAt(0).toUpperCase() + first.slice(1);
}
