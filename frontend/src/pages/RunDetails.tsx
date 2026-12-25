import { useEffect, useState } from 'react';
import { ApiError, getRun, messageOf } from '../api.ts';
import Progress from '../components/Progress.tsx';
import Report from '../components/Report.tsx';
import type { Run } from '../types.ts';

/** Opens the browser's print window, where the report can be saved as a PDF. */
function printReport(run: Run) {
  const title = document.title;
  document.title = `TestPilot report ${new URL(run.url).hostname} ${run.startedAt.slice(0, 10)}`; // suggested file name
  window.print();
  document.title = title;
}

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
          {run && <p className="muted">Started {new Date(run.startedAt).toLocaleString()}</p>}
        </div>
        <div className="page-actions">
          <a className="link" href="#/history">Back to history</a>
          {run && run.status !== 'running' && <button className="primary" type="button" onClick={() => printReport(run)}>Download PDF</button>}
        </div>
      </div>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {!run && !error && <p className="muted" role="status">Loading</p>}
      {run && <Progress run={run} />}
      {run && <Report run={run} />}
    </>
  );
}
