import type {
  Health, LoginInput, Project, ProjectInput, RegisterInput, Run, RunSummary, StartRunInput, User, UserSummary,
} from './types.ts';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new Error('Cannot reach the backend. Check that it is running.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    // App.tsx shows the login page when a login ends while the app is open.
    if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('login-ended'));
    const message = data?.error ?? 'The backend is not responding. Check that it is running on port 4000.';
    throw new ApiError(message, response.status);
  }
  return data;
}

export const getHealth = () => request<Health>('/health');
export const getRun = (id: string) => request<Run>(`/runs/${id}`);
export const startRun = (body: StartRunInput) =>
  request<Run>('/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const screenshotUrl = (runId: string, file: string) => `/api/runs/${runId}/screenshots/${file}`;

export const register = (body: RegisterInput) =>
  request<User>('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const login = (body: LoginInput) =>
  request<User>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const logout = () =>
  request<{ ok: boolean }>('/auth/logout', {
    method: 'POST',
  });

export const getMe = () => request<User>('/auth/me');

export const listRuns = () => request<RunSummary[]>('/runs');

export const listProjects = () => request<Project[]>('/projects');
export const createProject = (body: ProjectInput) =>
  request<Project>('/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const deleteProject = (id: string) => request<{ ok: boolean }>(`/projects/${id}`, { method: 'DELETE' });

export const listUsers = () => request<UserSummary[]>('/users');
