import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';
import { json, mockBackend } from './mockBackend.js';

// jsdom has no WebGL.
vi.mock('../src/scene/OceanScene.jsx', () => ({ default: () => null }));

const button = (name) => screen.getByRole('button', { name });

async function renderOnline() {
  const backend = mockBackend();
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText(/Tick 0/);
  return { backend, user };
}

describe('controls', () => {
  it('steps once per click', async () => {
    const { backend, user } = await renderOnline();
    await user.click(button('Step'));
    await screen.findByText(/Tick 1/);
    expect(backend.calls('/api/step')).toHaveLength(1);
  });

  it('resets with the typed seed', async () => {
    const { backend, user } = await renderOnline();
    await user.type(screen.getByLabelText('Seed'), '42');
    await user.click(button('Reset'));
    await waitFor(() => expect(backend.calls('/api/reset')).toHaveLength(1));
    expect(JSON.parse(backend.calls('/api/reset')[0][1].body)).toEqual({ seed: 42 });
  });

  it('blocks reset for a non-integer seed', async () => {
    const { user } = await renderOnline();
    await user.type(screen.getByLabelText('Seed'), '1.5');
    expect(button('Reset').disabled).toBe(true);
  });

  it('plays repeatedly until paused', async () => {
    const { backend, user } = await renderOnline();
    await user.click(button('Play'));
    expect(button('Step').disabled).toBe(true);
    await waitFor(() => expect(backend.calls('/api/step').length).toBeGreaterThan(2));
    await user.click(button('Pause'));
    const count = backend.calls('/api/step').length;
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(backend.calls('/api/step')).toHaveLength(count);
  });

  it('shows a message and disables controls when unreachable, then recovers', async () => {
    const backend = mockBackend();
    backend.online = false;
    const user = userEvent.setup();
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Cannot reach the backend/);
    for (const name of ['Reset', 'Step', 'Play']) expect(button(name).disabled).toBe(true);

    backend.online = true;
    await user.click(button('Retry now'));
    await screen.findByText(/Tick 0/);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Step').disabled).toBe(false);
  });

  it('stops playing when the backend goes away', async () => {
    const { backend, user } = await renderOnline();
    await user.click(button('Play'));
    backend.online = false;
    await screen.findByRole('alert');
    expect(button('Play').disabled).toBe(true);
  });

  it('shows the error from a rejected request', async () => {
    const { backend, user } = await renderOnline();
    backend.fetch.mockImplementationOnce(async () => json({ error: 'bad actions' }, 400));
    await user.click(button('Step'));
    expect((await screen.findByRole('alert')).textContent).toBe('bad actions');
  });
});
