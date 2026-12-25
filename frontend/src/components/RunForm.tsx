import { useState, type SubmitEvent } from 'react';
import type { Health, Project, StartRunInput } from '../types.ts';

interface Props {
  health: Health | null;
  busy: boolean;
  projects: Project[];
  projectId?: string;
  onStart: (values: StartRunInput) => void;
}

export default function RunForm({ health, busy, projects, projectId: initialId, onStart }: Props) {
  const initial = projects.find(({ id }) => id === initialId);
  const [projectId, setProjectId] = useState(initial?.id ?? '');
  const [url, setUrl] = useState(initial?.url ?? 'https://www.saucedemo.com');
  const [objective, setObjective] = useState(
    initial ? '' : 'Test login and checkout. Use standard_user and problem_user with the password secret_sauce.',
  );

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onStart({ url, objective, projectId: projectId || undefined });
  }

  function chooseProject(id: string) {
    setProjectId(id);
    const project = projects.find((item) => item.id === id);
    if (project) setUrl(project.url);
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
        {projects.length > 0 && (
          <>
            <label htmlFor="project">Project (optional)</label>
            <select id="project" value={projectId} onChange={(e) => chooseProject(e.target.value)} disabled={busy}>
              <option value="">No project</option>
              {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </>
        )}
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
        <button type="submit" disabled={busy}>{busy ? 'Starting the test' : 'Start AI Testing'}</button>
      </form>
    </section>
  );
}
