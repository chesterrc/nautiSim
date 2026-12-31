import { describe, expect, it, vi } from 'vitest';
import { ApiError, UnreachableError, getHealth, getState, reset, step } from '../src/api.js';
import { STATE, json, mockBackend } from './mockBackend.js';

const respondWith = (response) => vi.stubGlobal('fetch', vi.fn(async () => response));

describe('API client', () => {
  it('reads health and state', async () => {
    mockBackend();
    await expect(getHealth()).resolves.toEqual({ status: 'ok' });
    await expect(getState()).resolves.toEqual(STATE);
  });

  it('sends the seed only when given, including 0', async () => {
    const backend = mockBackend();
    await reset();
    await reset(0);
    const calls = backend.calls('/api/reset');
    expect(calls.map(([, options]) => options.method)).toEqual(['POST', 'POST']);
    expect(calls.map(([, options]) => JSON.parse(options.body))).toEqual([{}, { seed: 0 }]);
  });

  it('posts actions, empty by default', async () => {
    const backend = mockBackend();
    await step();
    await step({ a: { throttle: 1, rudder: -0.5 } });
    expect(backend.calls('/api/step').map(([, options]) => JSON.parse(options.body))).toEqual([
      { actions: {} },
      { actions: { a: { throttle: 1, rudder: -0.5 } } },
    ]);
  });

  it('surfaces the backend error message on 400', async () => {
    respondWith(json({ error: 'bad seed' }, 400));
    const failure = await reset(1).catch((error) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ message: 'bad seed', status: 400 });
  });

  it.each([
    ['a network failure', () => Promise.reject(new TypeError('fetch failed'))],
    ['an empty proxy 500', async () => new Response('', { status: 500 })],
    ['an HTML page', async () => new Response('<!doctype html>', { status: 200 })],
  ])('reports %s as unreachable', async (_name, fake) => {
    vi.stubGlobal('fetch', vi.fn(fake));
    await expect(getState()).rejects.toBeInstanceOf(UnreachableError);
  });

  it('rejects a malformed state', async () => {
    respondWith(json({ tick: 1 }));
    await expect(getState()).rejects.toBeInstanceOf(ApiError);
  });
});
