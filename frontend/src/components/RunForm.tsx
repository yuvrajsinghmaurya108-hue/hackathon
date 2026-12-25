import { useState, type SubmitEvent } from 'react';
import type { Health, StartRunInput } from '../types.ts';

interface Props {
  health: Health | null;
  busy: boolean;
  onStart: (values: StartRunInput) => void;
}

export default function RunForm({ health, busy, onStart }: Props) {
  const [url, setUrl] = useState('https://www.saucedemo.com');
  const [objective, setObjective] = useState(
    'Test login and checkout. Use standard_user and problem_user with the password secret_sauce.',
  );

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onStart({ url, objective });
  }

  const hosts = health?.allowedHosts ?? [];

  return (
    <section className="panel start">
      <div className="intro">
        <h1>Test a website</h1>
        <p>Enter a website and what you want checked. TestPilot explores the pages, writes test cases, and runs them in a real browser.</p>
        <p className="muted">
          Only test sites you own or have permission to test.
          {hosts.length > 0 && !hosts.includes('*') && <> Approved sites: {hosts.join(', ')}.</>}
        </p>
      </div>
      <form onSubmit={submit}>
        <label htmlFor="url">Website URL</label>
        <input id="url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy} />
        <label htmlFor="objective">Testing objective</label>
        <textarea
          id="objective"
          rows={3}
          required
          minLength={5}
          maxLength={1000}
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          disabled={busy}
        />
        <button type="submit" disabled={busy}>{busy ? 'Testing in progress' : 'Start AI Testing'}</button>
      </form>
    </section>
  );
}
