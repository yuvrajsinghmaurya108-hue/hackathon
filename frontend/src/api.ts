import type { ApiError, Health, Run, StartRunRequest } from '../../shared/types.ts';

export class RequestError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new RequestError('Cannot reach the backend. Check that it is running.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const message = (data as ApiError | null)?.error ?? 'The backend is not responding. Check that it is running on port 4000.';
    throw new RequestError(message, response.status);
  }
  return data as T;
}

export const getHealth = () => request<Health>('/health');
export const getRun = (id: string) => request<Run>(`/runs/${id}`);
export const startRun = (body: StartRunRequest) =>
  request<Run>('/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const screenshotUrl = (runId: string, file: string) => `/api/runs/${runId}/screenshots/${file}`;
