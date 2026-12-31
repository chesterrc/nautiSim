const TIMEOUT_MS = 5000;

/** True only if GET /api/health answers {"status":"ok"}. */
export async function checkHealth() {
  try {
    const response = await fetch('/api/health', { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const data = await response.json();
    return response.ok && data.status === 'ok';
  } catch {
    // Network failure, timeout, or a non-JSON answer such as the dev proxy's
    // empty 5xx when Flask is not running.
    return false;
  }
}
