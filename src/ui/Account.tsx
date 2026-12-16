import { useState, type FormEvent } from 'react';
import { loadSync, useCloud } from '../cloud/account';
import { cloudEnabled } from '../cloud/config';

const STATUS = { off: '', connecting: 'Connecting…', saving: 'Saving…', synced: '✓ Shared', error: '⚠ Not syncing' };

export function Account() {
  const { user, status, error } = useCloud();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  if (!cloudEnabled) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFailed(null);
    try {
      await (await loadSync()).login(name, password);
      setPassword('');
      setOpen(false);
    } catch (err) {
      const code = (err as { code?: string }).code;
      setFailed(code === 'auth/invalid-credential' ? 'Wrong username or password.' : (err as Error).message);
    }
  };

  if (user)
    return (
      <div className="group">
        <span className="muted" title={error ?? `Signed in as ${user}`}>{STATUS[status]}</span>
        <button onClick={async () => (await loadSync()).logout()} title={`Signed in as ${user}`}>Sign out</button>
      </div>
    );

  return (
    <div className="group account">
      <button onClick={() => setOpen(!open)}>Sign in</button>
      {open && (
        <form className="login" onSubmit={submit}>
          <input placeholder="Username" autoComplete="username" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          <input placeholder="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button className="primary" type="submit">Sign in</button>
          {(failed ?? error) && <small>{failed ?? error}</small>}
        </form>
      )}
    </div>
  );
}
