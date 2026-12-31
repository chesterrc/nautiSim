import { describe, expect, it, vi } from 'vitest';
import { checkHealth } from '../src/api.js';

describe('checkHealth', () => {
  it('is true when GET /api/health answers ok', async () => {
    const fetch = vi.fn(async () => Response.json({ status: 'ok' }));
    vi.stubGlobal('fetch', fetch);
    await expect(checkHealth()).resolves.toBe(true);
    expect(fetch.mock.calls[0][0]).toBe('/api/health');
  });

  it.each([
    ['a network failure', () => Promise.reject(new TypeError('fetch failed'))],
    ['an empty proxy 500', async () => new Response('', { status: 500 })],
    ['an HTML page', async () => new Response('<!doctype html>')],
    ['another status', async () => Response.json({ status: 'starting' })],
    ['an error status', async () => Response.json({ status: 'ok' }, { status: 503 })],
  ])('is false for %s', async (_name, fake) => {
    vi.stubGlobal('fetch', vi.fn(fake));
    await expect(checkHealth()).resolves.toBe(false);
  });
});
