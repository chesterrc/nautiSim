import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';

// jsdom has no WebGL.
vi.mock('../src/globe/Globe.jsx', () => ({ default: () => <div data-testid="globe" /> }));

describe('App', () => {
  it('opens on the StartPage with the globe, title and data credit', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'nautiSIM' })).toBeTruthy();
    expect(screen.getByTestId('globe')).toBeTruthy();
    expect(screen.getByText('Made with Natural Earth.')).toBeTruthy();
  });

  it('shows no backend connection status', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<App />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
