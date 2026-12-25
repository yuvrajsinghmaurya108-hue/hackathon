import { useState } from 'react';
import type { AiSource, TestResult } from '../../../shared/types.ts';
import { screenshotUrl } from '../api.ts';

interface Props {
  result: TestResult;
  runId: string;
  suggestionSource: AiSource | null;
}
import type { AiSource, TestResult } from '../types.ts';

interface Props {
  result: TestResult;
  runId: string;
  suggestionSource: AiSource | null;
}

export default function ResultRow({ result, runId, suggestionSource }: Props) {
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? result.status === 'failed'; // failures start open
  const detailsId = `details-${result.id}`;

  return (
    <>
      <tr>
        <td className="id">{result.id}</td>
        <td>{result.name}</td>
        <td><span className={`badge badge-${result.status}`}>{result.status}</span></td>
        <td className="time">{(result.durationMs / 1000).toFixed(1)} s</td>
        <td>
          <button className="link" type="button" aria-expanded={open} aria-controls={detailsId}
            aria-label={`${open ? 'Hide' : 'Show'} details for ${result.name}`} onClick={() => setToggled(!open)}>
            {open ? 'Hide' : 'Details'}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="details" id={detailsId}>
          <td colSpan={5}>
            <div className="details-grid">
              <div>
                <p>{result.description}</p>
                <p><strong>Expected:</strong> {result.expectedResult}</p>
                {result.error && <p className="error"><strong>Actual:</strong> {result.error}</p>}
                {result.suggestion && (
                  <div className="suggestion">
                    <strong>{suggestionSource === 'mock' ? 'Suggested fix (rule-based, not AI)' : 'Suggested fix (AI-generated)'}</strong>
                    <p>{result.suggestion}</p>
                    <small>This is a suggestion. Confirm the cause before changing code.</small>
                  </div>
                )}
                <ol className="steps">
                  {result.steps.map((step, i) => (
                    <li key={i} className={`step-${step.status.replace(' ', '-')}`}>
                      {step.description} <em>{step.status}</em>
                    </li>
                  ))}
                </ol>
                {result.consoleErrors.length > 0 && (
                  <details>
                    <summary>Browser console errors</summary>
                    <ul>{result.consoleErrors.map((text, i) => <li key={i}>{text}</li>)}</ul>
                  </details>
                )}
              </div>
              {result.screenshot && (
                <a href={screenshotUrl(runId, result.screenshot)} target="_blank" rel="noreferrer">
                  <img src={screenshotUrl(runId, result.screenshot)} alt={`Page when "${result.name}" stopped`} />
                </a>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
