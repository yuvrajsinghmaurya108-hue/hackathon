import { useEffect, useState } from 'react';
import { listUsers, messageOf } from '../api.ts';
import type { UserSummary } from '../types.ts';

export default function Users() {
  const [users, setUsers] = useState<UserSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    listUsers()
      .then((list) => !stopped && setUsers(list))
      .catch((err) => !stopped && setError(messageOf(err)));
    return () => { stopped = true; };
  }, []);

  return (
    <>
      <h1>Users</h1>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {!users && !error && <p className="muted" role="status">Loading</p>}
      {users && (
        <ul className="list">
          {users.map((user) => (
            <li key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <p className="muted">{user.email}, joined {new Date(user.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="counts">
                <span className="badge">{user.role === 'ADMIN' ? 'Admin' : 'Tester'}</span>
                <span className="muted">Test runs: {user.runs}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
