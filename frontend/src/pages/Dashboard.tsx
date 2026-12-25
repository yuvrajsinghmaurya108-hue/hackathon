import { useEffect, useState } from 'react';
import { getRun, startRun } from '../api.js';
import Progress from '../components/Progress.jsx';
import Report from '../components/Report.jsx';
import RunForm from '../components/RunForm.jsx';

export default function Dashboard({ health }) {
  const [run, setRun] = useState(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const runId = run?.id;
  const running = run?.status === 'running';

  useEffect(() => {
    if (!runId || !running) return;
    let timer;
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
        setError(err.message);
        if (err.status === 404) {
          setRun(null);
          return;
        }
      }
      timer = setTimeout(poll, 1000);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [runId, running]);

  async function handleStart(values) {
    setStarting(true);
    setError('');
    setRun(null);
    try {
      setRun(await startRun(values));
    } catch (err) {
      setError(err.message);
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
