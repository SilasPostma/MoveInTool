/**
 * Three-way merge between this browser (local), the shared database (remote)
 * and what both had at the last successful sync (base). Entries are serialized strings.
 */
export type Entries = Record<string, string>;

export type Merge = {
  /** what this browser should show */
  local: Entries;
  /** changes to send to the database; null deletes */
  push: Record<string, string | null>;
  /** local versions that lost against the database and should be kept as copies */
  conflicts: string[];
  base: Entries;
};

/**
 * @param first true for the first sync after sign-in: if both sides changed, the database wins and the
 *   local version is reported as a conflict. Afterwards (live editing) the latest local edit wins.
 * @param disposable local entries that may be dropped silently (the untouched starting layout)
 */
export function merge(local: Entries, remote: Entries, base: Entries, first: boolean, disposable: (id: string, value: string) => boolean = () => false): Merge {
  const out: Merge = { local: {}, push: {}, conflicts: [], base: {} };
  const remoteEmpty = Object.keys(remote).length === 0;
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base)])) {
    const l = local[id];
    const r = remote[id];
    const b = base[id];
    let keep: string | undefined;
    if (l === r) keep = r;
    else if (b === undefined && r === undefined) {
      // new in this browser
      if (remoteEmpty || !disposable(id, l!)) keep = l;
    } else if (l === b) keep = r; // only the database changed
    else if (r === b) keep = l; // only this browser changed
    else if (b === undefined && l === undefined) keep = r;
    else if (first) {
      keep = r;
      if (l !== undefined && !disposable(id, l)) out.conflicts.push(id);
    } else keep = l;

    if (keep !== undefined) out.local[id] = keep;
    if (keep !== r) out.push[id] = keep ?? null;
    // the base only moves to what the database is known to hold; pushes move it once they succeed
    if (r !== undefined) out.base[id] = r;
  }
  return out;
}
