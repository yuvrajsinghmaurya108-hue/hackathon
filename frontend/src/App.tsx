import { useEffect, useState } from 'react';
import { ApiError, getHealth, getMe, logout, messageOf } from './api.ts';
import Dashboard from './pages/Dashboard.tsx';
import History from './pages/History.tsx';
import Login from './pages/Login.tsx';
import Projects from './pages/Projects.tsx';
import Register from './pages/Register.tsx';
import RunDetails from './pages/RunDetails.tsx';
import Users from './pages/Users.tsx';
import type { Health, User } from './types.ts';

// 'open' means the backend has no database, so it runs without login or saved data.
type Session = { state: 'loading' | 'out' | 'open' } | { state: 'error'; message: string } | { state: 'in'; user: User };

const readPath = () => window.location.hash.slice(1) || '/';

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [offline, setOffline] = useState(false);
  const [session, setSession] = useState<Session>({ state: 'loading' });
  const [path, setPath] = useState(readPath);

  useEffect(() => {
    const onHash = () => setPath(readPath());
    const onLoginEnded = () => setSession({ state: 'out' });
    window.addEventListener('hashchange', onHash);
    window.addEventListener('login-ended', onLoginEnded);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('login-ended', onLoginEnded);
    };
  }, []);

  useEffect(() => {
    let timer: number | undefined;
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
          timer = window.setTimeout(check, 3000);
        });
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  const connected = health !== null;
  useEffect(() => {
    if (connected) checkSession();
  }, [connected]);

  function checkSession() {
    setSession({ state: 'loading' });
    getMe()
      .then((user) => setSession({ state: 'in', user }))
      .catch((error) => {
        const status = error instanceof ApiError ? error.status : 0;
        if (status === 401) setSession({ state: 'out' });
        else if (status === 404) setSession({ state: 'open' });
        else setSession({ state: 'error', message: messageOf(error) });
      });
  }

  function handleLogin(user: User) {
    if (path === '/login' || path === '/register') window.location.hash = '/';
    setSession({ state: 'in', user });
  }

  async function handleLogout() {
    try {
      await logout();
      window.location.hash = '/login';
      setSession({ state: 'out' });
    } catch (error) {
      setSession({ state: 'error', message: messageOf(error) });
    }
  }

  const user = session.state === 'in' ? session.user : null;
  const mode = offline ? 'Backend offline' : !health ? 'Connecting' : health.aiMode === 'mock' ? 'Demo mode, no AI' : 'AI connected';

  function page() {
    if (session.state === 'loading') return <p className="muted" role="status">{offline ? 'Waiting for the backend. Check that it is running.' : 'Loading'}</p>;
    if (session.state === 'error') {
      return (
        <div className="notice notice-bad" role="alert">
          {session.message} <button className="link" type="button" onClick={checkSession}>Try again</button>
        </div>
      );
    }
    if (session.state === 'out') return path === '/register' ? <Register onSuccess={handleLogin} /> : <Login onSuccess={handleLogin} />;

    const [, name, id] = path.split('/');
    if (name === 'runs' && id) return <RunDetails key={id} runId={id} />;
    if (name === 'history') return <History showUser={user?.role === 'ADMIN'} />;
    if (name === 'projects' && user) return <Projects />;
    if (name === 'users' && user?.role === 'ADMIN') return <Users />;
    return <Dashboard key={id} health={health} hasProjects={user !== null} projectId={name === 'new' ? id : undefined} />;
  }

  const links = [
    ['/', 'New test'],
    ['/history', 'History'],
    ...(user ? [['/projects', 'Projects']] : []),
    ...(user?.role === 'ADMIN' ? [['/users', 'Users']] : []),
  ];
  const isCurrent = (href: string) => (href === '/' ? path === '/' || path.startsWith('/new/') : path.startsWith(href));

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <strong>TestPilot AI</strong>
          <span>Autonomous Website QA Tester</span>
        </div>
        <span className={`mode ${offline ? 'mode-off' : ''}`}>{mode}</span>
      </header>
      {(user || session.state === 'open') && (
        <div className="menu">
          <nav aria-label="Main">
            {links.map(([href, label]) => (
              <a key={href} href={`#${href}`} aria-current={isCurrent(href) ? 'page' : undefined}>{label}</a>
            ))}
          </nav>
          {user && (
            <div className="account">
              <span>{user.name} ({user.role === 'ADMIN' ? 'Admin' : 'Tester'})</span>
              <button className="link" type="button" onClick={handleLogout}>Log out</button>
            </div>
          )}
        </div>
      )}
      <main>{page()}</main>
    </>
  );
}
