import { vi } from 'vitest';

export const STATE = {
  tick: 0,
  bounds: { width: 1000, height: 600 },
  ships: [{ id: 'a', x: 100, y: 100, heading: 0, speed: 0 }],
};

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** Replace fetch with a tiny in-memory version of the API contract. */
export function mockBackend() {
  const backend = { online: true, tick: 0 };
  backend.fetch = vi.fn(async (path) => {
    if (!backend.online) throw new TypeError('fetch failed');
    if (path === '/api/health') return json({ status: 'ok' });
    if (path === '/api/reset') backend.tick = 0;
    if (path === '/api/step') backend.tick += 1;
    return json({ ...STATE, tick: backend.tick });
  });
  backend.calls = (path) => backend.fetch.mock.calls.filter(([url]) => url === path);
  vi.stubGlobal('fetch', backend.fetch);
  return backend;
}
