const TIMEOUT_MS = 5000;

/** The backend could not be reached, or what answered is not the nautiSIM API. */
export class UnreachableError extends Error {
  name = 'UnreachableError';
}

/** The backend answered and rejected the request. */
export class ApiError extends Error {
  name = 'ApiError';

  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, body) {
  const options = { signal: AbortSignal.timeout(TIMEOUT_MS) };
  if (body !== undefined) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response;
  let data = null;
  try {
    response = await fetch(path, options);
    data = await response.json();
  } catch (cause) {
    // No response at all is a network failure or timeout. A response that is not
    // JSON is, for example, the dev proxy's empty 5xx when Flask is not running.
    if (!response) throw new UnreachableError('No response from the backend', { cause });
  }

  if (!response.ok) {
    if (typeof data?.error === 'string') throw new ApiError(data.error, response.status);
    throw new UnreachableError(`Backend returned HTTP ${response.status}`);
  }
  if (data === null) throw new UnreachableError('Backend response was not JSON');
  return data;
}

function asState(data) {
  if (!data?.bounds || !Array.isArray(data.ships)) {
    throw new ApiError('Backend returned an invalid state', 200);
  }
  return data;
}

export async function getHealth() {
  const data = await request('/api/health');
  if (data.status !== 'ok') throw new UnreachableError('Backend is not healthy');
  return data;
}

export const getState = async () => asState(await request('/api/state'));

export const reset = async (seed) =>
  asState(await request('/api/reset', seed === undefined ? {} : { seed }));

export const step = async (actions = {}) =>
  asState(await request('/api/step', { actions }));
