import { useEffect, useState } from 'react';
import { getHealth } from './api.js';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  const [health, setHealth] = useState(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let timer;
    let stopped = false;
    const check = () =>
      getHealth()
        .then((data) => {
          if (stopped) return;
          setHealth(data);
          setOffline(false);
        })
        .catch(() => {
          if (stopped) return;
          setOffline(true);
          timer = setTimeout(check, 3000);
        });
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  const mode = offline ? 'Backend offline' : !health ? 'Connecting' : health.aiMode === 'mock' ? 'Demo mode, no AI' : 'AI connected';

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <strong>TestPilot AI</strong>
          <span>Autonomous Website QA Tester</span>
        </div>
        <span className={`mode ${offline ? 'mode-off' : ''}`}>{mode}</span>
      </header>
      <main>
        <Dashboard health={health} />
      </main>
    </>
  );
}
