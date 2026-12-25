import { useEffect, useState } from 'react';
import { ApiError, getRun, startRun } from '../api.ts';
import Progress from '../components/Progress.tsx';
import Report from '../components/Report.tsx';
import RunForm from '../components/RunForm.tsx';
import type { Health, Run, StartRunInput } from '../types.ts';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

export default function Dashboard({ health }: { health: Health | null }) {
  const [run, setRun] = useState<Run | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const runId = run?.id;
  const running = run?.status === 'running';

  useEffect(() => {
    if (!runId || !running) return;
    let timer: number | undefined;
    let stopped = false;
    const poll = async () => {
      try {
        const latest = await getRun(runId);
        if (stopped) return;
        setRun(latest);
        setError('');
        if (latest.status !== 'running') return;
      } catch (err) {
        if (stopped) return;
        setError(messageOf(err));
        if (err instanceof ApiError && err.status === 404) {
          setRun(null);
          return;
        }
      }
      timer = window.setTimeout(poll, 1000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [runId, running]);

  async function handleStart(values: StartRunInput) {
    setStarting(true);
    setError('');
    setRun(null);
    try {
      setRun(await startRun(values));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <RunForm health={health} busy={starting || running} onStart={handleStart} />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {run && <Progress run={run} />}
      {run && <Report run={run} />}
    </>
  );
}
