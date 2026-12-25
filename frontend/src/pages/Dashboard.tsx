import { useEffect, useState } from 'react';
import { listProjects, messageOf, startRun } from '../api.ts';
import RunForm from '../components/RunForm.tsx';
import type { Health, Project, StartRunInput } from '../types.ts';

interface Props {
  health: Health | null;
  hasProjects: boolean;
  projectId?: string;
}

export default function Dashboard({ health, hasProjects, projectId }: Props) {
  const [projects, setProjects] = useState<Project[] | null>(hasProjects ? null : []);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hasProjects) return;
    let stopped = false;
    listProjects()
      .then((list) => !stopped && setProjects(list))
      .catch((err) => {
        if (stopped) return;
        setProjects([]);
        setError(messageOf(err));
      });
    return () => { stopped = true; };
  }, [hasProjects]);

  async function handleStart(values: StartRunInput) {
    setStarting(true);
    setError('');
    try {
      const run = await startRun(values);
      window.location.hash = `/runs/${run.id}`;
    } catch (err) {
      setError(messageOf(err));
      setStarting(false);
    }
  }

  if (!projects) return <p className="muted" role="status">Loading</p>;
  return (
    <>
      <RunForm health={health} busy={starting} projects={projects} projectId={projectId} onStart={handleStart} />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </>
  );
}
