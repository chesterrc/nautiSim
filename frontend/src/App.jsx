import Controls from './components/Controls.jsx';
import OceanScene from './scene/OceanScene.jsx';
import { useSimulation } from './useSimulation.js';

export default function App() {
  const sim = useSimulation();

  return (
    <main>
      <OceanScene state={sim.state} />
      <div className="hud">
        <h1>nautiSIM</h1>
        {sim.connection === 'connecting' && <p>Connecting to the backend…</p>}
        {sim.connection === 'offline' && (
          <div className="banner" role="alert">
            <p>
              <strong>Cannot reach the backend.</strong> Check that it is running on
              http://localhost:5000. Retrying automatically.
            </p>
            <button type="button" onClick={sim.retry}>
              Retry now
            </button>
          </div>
        )}
        {sim.error && (
          <p className="banner" role="alert">
            {sim.error}
          </p>
        )}
        {sim.state && (
          <p>
            Tick {sim.state.tick} · {sim.state.ships.length} ships
          </p>
        )}
        <Controls
          disabled={sim.connection !== 'online' || !sim.state}
          busy={sim.busy}
          playing={sim.playing}
          onReset={sim.reset}
          onStep={sim.step}
          onTogglePlay={sim.togglePlay}
        />
      </div>
    </main>
  );
}
