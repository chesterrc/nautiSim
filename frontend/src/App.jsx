import { useEffect, useState } from 'react';
import { checkHealth } from './api.js';
import OceanScene from './scene/OceanScene.jsx';

export const CHECK_INTERVAL_MS = 3000;

export default function App() {
  const [connected, setConnected] = useState(null); // null until the first check

  useEffect(() => {
    let timer;
    let stopped = false;
    const check = async () => {
      const ok = await checkHealth();
      if (stopped) return;
      setConnected(ok);
      timer = setTimeout(check, CHECK_INTERVAL_MS);
    };
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <main>
      <OceanScene />
      <div className="hud">
        <h1>nautiSIM</h1>
        {connected === null && <p role="status">Connecting to the backend…</p>}
        {connected === true && <p role="status">Connected to the backend.</p>}
        {connected === false && (
          <p className="banner" role="alert">
            <strong>Cannot reach the backend.</strong> Check that it is running on
            http://localhost:5000. Retrying automatically.
          </p>
        )}
      </div>
    </main>
  );
}
