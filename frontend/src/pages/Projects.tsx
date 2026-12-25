import { useEffect, useState, type SubmitEvent } from 'react';
import { createProject, deleteProject, listProjects, messageOf } from '../api.ts';
import type { Project } from '../types.ts';

const EMPTY = { name: '', url: '', description: '' };

export default function Projects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    listProjects()
      .then((list) => !stopped && setProjects(list))
      .catch((err) => !stopped && setError(messageOf(err)));
    return () => { stopped = true; };
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    run(async () => {
      const project = await createProject(form);
      setProjects((list) => [project, ...(list ?? [])]);
      setForm(EMPTY);
    });
  }

  function remove({ id, name }: Project) {
    if (!window.confirm(`Delete the project "${name}"? Its test runs stay in your history.`)) return;
    run(async () => {
      await deleteProject(id);
      setProjects((list) => list?.filter((project) => project.id !== id) ?? null);
    });
  }

  return (
    <>
      <h1>Projects</h1>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <section className="panel start">
        <div className="intro">
          <h2>Add a project</h2>
          <p>Save a website you test often, so you can start a test for it quickly.</p>
        </div>
        <form onSubmit={submit}>
          <label htmlFor="project-name">Name</label>
          <input id="project-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <label htmlFor="project-url">Website URL</label>
          <input id="project-url" type="url" required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <label htmlFor="project-description">Description (optional)</label>
          <input id="project-description" maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button type="submit" disabled={busy}>Add project</button>
        </form>
      </section>
      {!projects && !error && <p className="muted" role="status">Loading</p>}
      {projects?.length === 0 && <p className="panel">No projects yet.</p>}
      {projects && projects.length > 0 && (
        <ul className="list">
          {projects.map((project) => (
            <li key={project.id}>
              <div>
                <strong>{project.name}</strong>
                <p className="muted">{project.url}</p>
                {project.description && <p>{project.description}</p>}
              </div>
              <div className="counts">
                <a className="link" href={`#/new/${project.id}`} aria-label={`Test ${project.name}`}>Test this site</a>
                <button className="link" type="button" disabled={busy} aria-label={`Delete ${project.name}`} onClick={() => remove(project)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
