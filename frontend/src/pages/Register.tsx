import { useState, type SubmitEvent } from 'react';
import { messageOf, register } from '../api.ts';
import type { User } from '../types.ts';

export default function Register({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (password !== repeat) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      onSuccess(await register({ name, email, password }));
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <section className="panel auth">
      <h1>Create an account</h1>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <form onSubmit={submit}>
        <label htmlFor="name">Name</label>
        <input id="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password (at least 8 characters)</label>
        <input id="password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <label htmlFor="repeat">Repeat password</label>
        <input id="repeat" type="password" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        <button type="submit" disabled={busy}>{busy ? 'Creating account' : 'Create account'}</button>
      </form>
      <p>Already have an account? <a className="link" href="#/login">Log in</a></p>
    </section>
  );
}
