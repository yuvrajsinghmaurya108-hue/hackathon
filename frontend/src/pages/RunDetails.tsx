import { useEffect, useState } from 'react';
import { ApiError, getRun, messageOf } from '../api.ts';
import Progress from '../components/Progress.tsx';
import Report from '../components/Report.tsx';
import type { Run } from '../types.ts';

/** Shows one run, and follows it while it is still running. */
export default function RunDetails({ runId }: { runId: string }) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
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
        if (err instanceof ApiError && [401, 404].includes(err.status)) return;
      }
      timer = window.setTimeout(poll, 1000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [runId]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Test run</h1>
          {run && <p className="muted">{run.objective}</p>}
        </div>
        <a className="link" href="#/history">Back to history</a>
      </div>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {!run && !error && <p className="muted" role="status">Loading</p>}
      {run && <Progress run={run} />}
      {run && <Report run={run} />}
    </>
  );
}
