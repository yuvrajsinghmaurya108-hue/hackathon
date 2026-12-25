import { useState, type SubmitEvent } from 'react';
import { login, messageOf } from '../api.ts';
import type { User } from '../types.ts';

export default function Login({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSuccess(await login({ email, password }));
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <section className="panel auth">
      <h1>Log in</h1>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <form onSubmit={submit}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" disabled={busy}>{busy ? 'Logging in' : 'Log in'}</button>
      </form>
      <p>New here? <a className="link" href="#/register">Create an account</a></p>
    </section>
  );
}
