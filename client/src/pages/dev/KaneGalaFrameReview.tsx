import { createRoot } from 'react-dom/client';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import PlayerCard from '../../components/game/PlayerCard';
import '../../index.css';
const kane = ALL_UNIQUE_CARDS.find(card => card.id === 'kane_ballon_dor_2026_unico')!;
const levels = [1, 2, 3, 4, 5] as const;
// Cada PNG é dimensionado sem deformar; o centro transparente é centrado sobre o molde da carta.
const placement = {
  2: { left: 0.0403, top: 0.0767, width: 1.0818, height: 1.1469 },
  3: { left: 0.0403, top: 0.0912, width: 1.0818, height: 1.1749 },
  4: { left: 0.0821, top: 0.1498, width: 1.1653, height: 1.2508 },
  5: { left: 0.0920, top: 0.1593, width: 1.1852, height: 1.2500 },
};
function Preview() {
  return <main className="gala-preview" style={{ minHeight: '100vh', overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 35%, #1a2c43, #0c1421 66%)', color: '#f3e8c8', padding: '18px 24px 12px', fontFamily: 'var(--font-ui), sans-serif' }}>
    <style>{`
      .gala-level [data-player-card] > img[src="/cards/card-frame.webp"], .gala-level [data-player-card] > div[style*="z-index: 1"] { display: none !important; }
      @media (max-width: 700px) {
        .gala-preview { padding: 12px !important; }
        .gala-preview header { margin-bottom: 10px !important; }
        .gala-preview header h1 { font-size: 18px !important; }
        .gala-preview header div { font-size: 9px !important; }
        .gala-frame-row { max-width: 435px !important; flex-wrap: wrap !important; }
        .gala-frame-item { width: 145px !important; height: 225px !important; flex-basis: 145px !important; }
        .gala-frame-card { height: 170px !important; margin-top: 18px !important; transform: scale(.68); transform-origin: top center; }
        .gala-frame-label { margin-top: 1px !important; font-size: 9px !important; }
      }
    `}</style>
    <header style={{ textAlign: 'center', marginBottom: 18 }}>
      <div style={{ fontSize: 9, letterSpacing: '.32em', textTransform: 'uppercase', color: '#d1b368', fontWeight: 700 }}>Bola de Ouro · prévia de encaixe</div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '.015em', margin: '6px 0 4px' }}>Harry Kane · molduras do Álbum</h1>
      <div style={{ fontSize: 11, color: '#a3b0c0' }}>★1 mantém a moldura padrão · ★2–★5 recebem a moldura da Bola de Ouro por cima da carta</div>
    </header>
    <div className="gala-frame-row" style={{ display: 'flex', justifyContent: 'center', width: '100%', maxWidth: 1200, margin: '0 auto' }}>
      {levels.map(level => {
        const p = level === 1 ? null : placement[level];
        const src = level === 1 ? null : `/cards/kane-gala-preview-source/album-level-${level}.webp`;
        return <figure key={level} className={`gala-frame-item${level === 1 ? '' : ' gala-level'}`} style={{ width: 240, height: 360, flex: '0 0 240px', margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="gala-frame-card" style={{ width: 150, height: 243, position: 'relative', marginTop: 36 }}>
            <div style={{ position: 'relative', zIndex: 1 }}><PlayerCard player={kane} scale={0.75} /></div>
            {p && src ? <img src={src} alt={`Moldura da Bola de Ouro nível ${level}`} draggable={false} style={{ position: 'absolute', left: `${-p.left * 100}%`, top: `${-p.top * 100}%`, width: `${p.width * 100}%`, height: `${p.height * 100}%`, zIndex: 10, maxWidth: 'none', pointerEvents: 'none', objectFit: 'fill' }} /> : null}
          </div>
          <figcaption className="gala-frame-label" style={{ marginTop: 38, color: level === 1 ? '#b9c4d2' : '#e1c276', fontSize: 11, fontWeight: 800, letterSpacing: '.1em' }}>★{level} {level === 1 ? 'PADRÃO' : 'BOLA DE OURO'}</figcaption>
        </figure>;
      })}
    </div>
  </main>;
}
createRoot(document.getElementById('root')!).render(<Preview />);
