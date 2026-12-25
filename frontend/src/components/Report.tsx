import type { Run, TestStatus } from '../types.ts';
import type { Run, TestStatus } from '../../../shared/types.ts';
import ResultRow from './ResultRow.tsx';

const count = (run: Run, status: TestStatus) => run.results.filter((result) => result.status === status).length;

export default function Report({ run }: { run: Run }) {
  const finished = run.status !== 'running';
  const blocked = count(run, 'blocked');

  return (
    <>
      {run.error && <p className="notice notice-bad" role="alert">{run.error}</p>}
      {run.warnings.map((warning) => <p className="notice" key={warning}>{warning}</p>)}

      {run.planned > 0 && (
        <section className="report" aria-label="QA report">
          <div className="report-head">
            <h2>{run.status === 'completed' ? 'QA report' : finished ? 'Incomplete QA report' : 'Results so far'}</h2>
            <p className="muted">
              {run.url}
              {run.planSource && (run.planSource === 'mock'
                ? '. Test cases came from built-in templates, not AI.'
                : '. Test cases were written by AI.')}
            </p>
          </div>

          <dl className="cards">
            <div><dt>Total tests</dt><dd>{run.planned}</dd></div>
            <div className="card-passed"><dt>Passed</dt><dd>{count(run, 'passed')}</dd></div>
            <div className="card-failed"><dt>Failed</dt><dd>{count(run, 'failed')}</dd></div>
            <div className="card-blocked"><dt>Blocked</dt><dd>{blocked}</dd></div>
          </dl>
          {blocked > 0 && <p className="muted">Blocked means a step could not be carried out, so the test proved nothing either way.</p>}

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>ID</th><th>Test</th><th>Result</th><th>Time</th><th><span className="sr-only">Details</span></th></tr>
              </thead>
              <tbody>
                {run.results.map((result) => (
                  <ResultRow key={result.id} result={result} runId={run.id} suggestionSource={run.suggestionSource} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {run.pages.length > 0 && (
        <section className="panel">
          <h2>Pages explored</h2>
          <ul className="pages">
            {run.pages.map((page) => (
              <li key={page.url}>
                <strong>{page.title || 'Untitled page'}</strong>
                <span>{page.url}</span>
                <span className="muted">
                  HTTP {page.status ?? 'unknown'}, links: {page.links}, buttons: {page.buttons}, fields: {page.fields}, console errors: {page.errors.length}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
