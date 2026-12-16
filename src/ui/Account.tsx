import { useState, type FormEvent, type ReactNode } from 'react';
import { loadSync, useCloud } from '../cloud/account';
import { cloudEnabled } from '../cloud/config';

/** Nothing of the app is shown until someone is signed in. */
export function SignInGate({ children }: { children: ReactNode }) {
  const ready = useCloud((s) => s.ready);
  const user = useCloud((s) => s.user);
  if (!cloudEnabled || user) return children;
  return <div className="gate">{ready ? <SignIn /> : <p className="muted">Loading…</p>}</div>;
}

function SignIn() {
  const error = useCloud((s) => s.error);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFailed(null);
    setBusy(true);
    try {
      await (await loadSync()).login(name, password);
    } catch (err) {
      const code = (err as { code?: string }).code;
      setFailed(code === 'auth/invalid-credential' ? 'Wrong username or password.' : (err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="login" onSubmit={submit}>
      <strong>MoveInTool</strong>
      <input placeholder="Username" autoComplete="username" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
      <input placeholder="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="primary" type="submit" disabled={busy}>Sign in</button>
      {(failed ?? error) && <small>{failed ?? error}</small>}
    </form>
  );
}

export function Account() {
  const user = useCloud((s) => s.user);
  if (!user) return null;
  return (
    <div className="group">
      <span className="muted">{user}</span>
      <button onClick={async () => (await loadSync()).logout()}>Sign out</button>
    </div>
  );
}
