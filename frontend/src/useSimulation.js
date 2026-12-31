import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from './api.js';

export const PLAY_INTERVAL_MS = 100;
export const RETRY_INTERVAL_MS = 3000;

export function useSimulation() {
  const [state, setState] = useState(null);
  const [connection, setConnection] = useState('connecting'); // | 'online' | 'offline'
  const [error, setError] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const queue = useRef(Promise.resolve());

  // Requests run one at a time, so a slow step can never land after a later reset.
  const run = useCallback((call) => {
    const result = queue.current.then(async () => {
      try {
        setState(await call());
        setConnection('online');
        setError(null);
        return true;
      } catch (failure) {
        setPlaying(false);
        if (failure instanceof api.UnreachableError) {
          setConnection('offline');
          setError(null);
        } else {
          setConnection('online');
          setError(failure.message);
        }
        return false;
      }
    });
    queue.current = result;
    return result;
  }, []);

  const connect = useCallback(
    () =>
      run(async () => {
        await api.getHealth();
        return api.getState();
      }),
    [run],
  );

  useEffect(() => {
    connect();
  }, [connect]);

  useEffect(() => {
    if (connection !== 'offline') return undefined;
    const timer = setInterval(connect, RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [connection, connect]);

  // Each step is scheduled only after the previous one has finished.
  useEffect(() => {
    if (!playing) return undefined;
    let timer;
    let cancelled = false;
    const tick = async () => {
      const ok = await run(() => api.step());
      if (ok && !cancelled) timer = setTimeout(tick, PLAY_INTERVAL_MS);
    };
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [playing, run]);

  const manual = async (call) => {
    setBusy(true);
    await run(call);
    setBusy(false);
  };

  return {
    state,
    connection,
    error,
    playing,
    busy,
    retry: connect,
    step: () => manual(() => api.step()),
    reset: (seed) => {
      setPlaying(false);
      return manual(() => api.reset(seed));
    },
    togglePlay: () => setPlaying((value) => !value),
  };
}
