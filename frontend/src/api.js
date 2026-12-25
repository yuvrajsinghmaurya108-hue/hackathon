async function request(path, options) {
  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new Error('Cannot reach the backend. Check that it is running.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error ?? 'The backend is not responding. Check that it is running on port 4000.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getHealth = () => request('/health');
export const getRun = (id) => request(`/runs/${id}`);
export const startRun = (body) =>
  request('/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const screenshotUrl = (runId, file) => `/api/runs/${runId}/screenshots/${file}`;
