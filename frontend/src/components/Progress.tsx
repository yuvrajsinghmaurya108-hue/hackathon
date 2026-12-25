import type { Run, RunStage } from '../types.ts';

const STAGES: [RunStage, string][] = [
  ['exploring', 'Explore'],
  ['planning', 'Plan tests'],
  ['testing', 'Run tests'],
  ['reviewing', 'Review failures'],
];

export default function Progress({ run }: { run: Run }) {
  if (run.status !== 'running') return null;

  const current = STAGES.findIndex(([key]) => key === run.stage);
  const latest = run.log.at(-1)?.message ?? 'Starting the browser';
  const testShare = run.planned ? run.results.length / run.planned : 0;
  const percent = { exploring: 10, planning: 25, testing: 35 + testShare * 55, reviewing: 93, done: 100 }[run.stage];

  return (
    <section className="panel" aria-label="Progress">
      <ol className="stages">
        {STAGES.map(([key, label], i) => (
          <li key={key} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>
            {label}
          </li>
        ))}
      </ol>
      <progress max="100" value={percent} aria-label="Test run progress" />
      <p className="latest" role="status">{latest}</p>
    </section>
  );
}
