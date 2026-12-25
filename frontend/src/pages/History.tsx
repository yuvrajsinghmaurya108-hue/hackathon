import { useEffect, useState } from 'react';
import { listRuns, messageOf } from '../api.ts';
import type { RunSummary } from '../types.ts';

const STATUS = { running: 'Running', completed: 'Finished', error: 'Stopped' };

const total = (runs: RunSummary[], key: 'passed' | 'failed' | 'blocked') => runs.reduce((sum, run) => sum + run[key], 0);

export default function History({ showUser }: { showUser: boolean }) {
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    listRuns()
      .then((list) => !stopped && setRuns(list))
      .catch((err) => !stopped && setError(messageOf(err)));
    return () => { stopped = true; };
  }, []);

  return (
    <>
      <h1>Test history</h1>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {!runs && !error && <p className="muted" role="status">Loading</p>}
      {runs?.length === 0 && <p className="panel">No tests yet. <a className="link" href="#/">Start your first test</a></p>}
      {runs && runs.length > 0 && (
        <>
          <dl className="cards">
            <div><dt>Test runs</dt><dd>{runs.length}</dd></div>
            <div className="card-passed"><dt>Tests passed</dt><dd>{total(runs, 'passed')}</dd></div>
            <div className="card-failed"><dt>Tests failed</dt><dd>{total(runs, 'failed')}</dd></div>
            <div className="card-blocked"><dt>Tests blocked</dt><dd>{total(runs, 'blocked')}</dd></div>
          </dl>
          <ul className="list">
            {runs.map((run) => (
              <li key={run.id}>
                <div>
                  <a className="link" href={`#/runs/${run.id}`}>{run.url}</a>
                  <p>{run.objective}</p>
                  <p className="muted">
                    {new Date(run.startedAt).toLocaleString()}
                    {run.project && `, project: ${run.project}`}
                    {showUser && `, by ${run.startedBy ?? 'a deleted user'}`}
                  </p>
                </div>
                <div className="counts">
                  <span className={`badge ${run.status === 'error' ? 'badge-failed' : ''}`}>{STATUS[run.status]}</span>
                  <span className="badge badge-passed">{run.passed} passed</span>
                  <span className="badge badge-failed">{run.failed} failed</span>
                  <span className="badge badge-blocked">{run.blocked} blocked</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
