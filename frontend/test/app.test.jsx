import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App, { CHECK_INTERVAL_MS } from '../src/App.jsx';

// jsdom has no WebGL.
vi.mock('../src/scene/OceanScene.jsx', () => ({ default: () => null }));

const ok = async () => Response.json({ status: 'ok' });
const down = () => Promise.reject(new TypeError('fetch failed'));

describe('App', () => {
  it('says it is connected', async () => {
    vi.stubGlobal('fetch', vi.fn(ok));
    render(<App />);
    expect(await screen.findByText('Connected to the backend.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('follows the backend going away and coming back', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(down);
    vi.stubGlobal('fetch', fetch);
    const nextCheck = () => act(() => vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS));

    await act(async () => {
      render(<App />);
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Cannot reach the backend/);

    fetch.mockImplementation(ok);
    await nextCheck();
    expect(screen.getByText('Connected to the backend.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    fetch.mockImplementation(down);
    await nextCheck();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
