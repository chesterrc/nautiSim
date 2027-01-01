import Globe from './globe/Globe.jsx';
import LaneNote from './globe/LaneNote.jsx';

export default function StartPage() {
  return (
    <main>
      <Globe />
      <div className="hud">
        <h1>nautiSIM</h1>
      </div>
      <LaneNote />
      <p className="credit">Made with Natural Earth.</p>
    </main>
  );
}
