import Globe from './globe/Globe.jsx';

export default function StartPage() {
  return (
    <main>
      <Globe />
      <div className="hud">
        <h1>nautiSIM</h1>
      </div>
      <p className="credit">Made with Natural Earth.</p>
    </main>
  );
}
