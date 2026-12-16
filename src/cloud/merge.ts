/**
 * Bring published designs into this browser. Entries are serialized strings:
 * local = this browser, remote = what is published, base = the published version this browser last had.
 * Local edits are never overwritten; they stay until they are published or reverted.
 */
export type Entries = Record<string, string>;

/**
 * @param disposable local entries that may be replaced silently (the untouched starting layout)
 */
export function pull(local: Entries, remote: Entries, base: Entries, disposable: (id: string, value: string) => boolean = () => false): { local: Entries; base: Entries } {
  const out = { local: {} as Entries, base: {} as Entries };
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)])) {
    const l = local[id];
    const r = remote[id];
    const b = base[id];
    const unchanged = l === undefined || l === r || l === b || (b === undefined && r !== undefined && disposable(id, l));
    // an unpublished design disappears only if this browser had it from there and did not change it
    const keep = !unchanged ? l : r !== undefined ? r : l === b ? undefined : l;
    if (keep !== undefined) out.local[id] = keep;
    if (r !== undefined) {
      // while local edits are kept, the old base stays, so a newer publication can still be noticed
      const next = unchanged || l === r ? r : b;
      if (next !== undefined) out.base[id] = next;
    }
  }
  return out;
}
