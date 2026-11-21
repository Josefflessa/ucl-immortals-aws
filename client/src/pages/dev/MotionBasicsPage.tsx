// Dev-only (#movimento): a camada básica de movimento proposta para as telas fora da competição, cada parte interativa e isolada.
// Nada aqui está ligado ao jogo. Regras em docs/design/ANIMACOES.md (movimento com função, sem brilho, sem cascata, reduzir movimento respeitado).
import { useEffect, useRef, useState } from 'react';
import { installUiSounds, playSound } from '../../audio/uiSound';
import CoinIcon from '../../components/game/CoinIcon';
import { easeOut } from '../../components/motion/motionMath';
import './motionBasics.css';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que sobe ou desce até o valor novo, sem mudar o valor real (o saldo já foi decidido). */
function useCountTo(target: number, ms = 650) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduced() || from.current === target) { from.current = target; setShown(target); return; }
    const start = performance.now();
    const base = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const value = Math.round(base + (target - base) * easeOut(p));
      from.current = value;
      setShown(value);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return shown;
}

function Section({ n, title, when, children }: { n: number; title: string; when: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-h">{n}. {title}</h2>
      <p className="mb-when">{when}</p>
      <div className="mb-box">{children}</div>
    </section>
  );
}

function Touch() {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const run = () => {
    if (state !== 'idle') return;
    setState('loading');
    timers.current = [window.setTimeout(() => { setState('done'); playSound('success'); }, 900), window.setTimeout(() => setState('idle'), 2200)];
  };
  return (
    <Section n={1} title="Resposta ao toque" when="Vale para todos os botões, cartões e linhas tocáveis. Toque e segure para ver o afundar.">
      <button type="button" className="mb-press" onClick={() => playSound('select')}><span>Cartão tocável (álbum, loja, missão)</span><span aria-hidden>›</span></button>
      <button type="button" className="mb-press" onClick={() => playSound('select')}><span>Linha de lista</span><span aria-hidden>›</span></button>
      <div className="mb-row">
        <button type="button" className="mb-act" data-state={state} disabled={state === 'loading'} aria-live="polite" onClick={run}>
          <span className="mb-act__label" key={state}>{state === 'idle' ? 'Resgatar pacote' : state === 'loading' ? 'Enviando…' : 'Resgatado ✓'}</span>
          <span className="mb-act__bar" />
        </button>
        <span className="mb-note">Botão de ação: enviando, depois feito, depois volta.</span>
      </div>
    </Section>
  );
}

const SCREENS = ['Início', 'Álbum', 'Loja'];
function Screens() {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back' | 'none'>('none');
  const [dot, setDot] = useState(true);
  const go = (next: number) => {
    if (next === i) return;
    setDir(next > i ? 'fwd' : 'back');
    setI(next);
    if (next === 2) setDot(false);
    playSound('tab');
  };
  return (
    <Section n={2} title="Troca de tela" when="Ao navegar pelas abas, só a tela que entra se move, vindo do lado da aba tocada. O indicador desliza em vez de acender e apagar.">
      <div className="mb-phone">
        <div className="mb-screen" data-dir={dir}>
          <div key={i}>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>{SCREENS[i]}</strong>
            <div className="mb-fake">Bloco de conteúdo</div>
            <div className="mb-fake">Bloco de conteúdo</div>
            <div className="mb-fake">Bloco de conteúdo</div>
          </div>
        </div>
        <nav className="mb-tabs" style={{ ['--n' as string]: SCREENS.length, ['--i' as string]: i }} aria-label="Abas de exemplo">
          <span className="mb-ind" aria-hidden />
          {SCREENS.map((name, k) => (
            <button key={name} type="button" className="mb-tab" aria-current={k === i ? 'page' : undefined} onClick={() => go(k)}>
              {name}{k === 2 && dot && <span className="mb-dot" aria-label="novidade" />}
            </button>
          ))}
        </nav>
      </div>
      <span className="mb-note">A bolinha de novidade aparece com uma batida e some ao abrir a aba Loja.</span>
    </Section>
  );
}

function Numbers() {
  const [balance, setBalance] = useState(1200);
  const [delta, setDelta] = useState<{ id: number; v: number } | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [bump, setBump] = useState(0);
  const shown = useCountTo(balance);
  const pill = useRef<HTMLSpanElement>(null);
  const chip = useRef<HTMLSpanElement>(null);
  const change = (v: number) => {
    setBalance(b => Math.max(0, b + v));
    setDelta({ id: Date.now(), v });
    setBump(k => k + 1);
    playSound(v > 0 ? 'coin' : 'spend');
  };
  // A moeda sai do prêmio e voa até o saldo: o movimento mostra de onde veio e para onde foi.
  const claim = () => {
    if (claimed || !pill.current || !chip.current) return;
    setClaimed(true);
    const a = chip.current.getBoundingClientRect();
    const b = pill.current.getBoundingClientRect();
    if (reduced()) { change(250); return; }
    const coin = document.createElement('span');
    coin.className = 'mb-coin';
    coin.textContent = '$';
    Object.assign(coin.style, { left: `${a.left + a.width / 2 - 14}px`, top: `${a.top + a.height / 2 - 14}px` });
    document.body.appendChild(coin);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = coin.animate(
      [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(1.1)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 0.9 }],
      { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    anim.onfinish = () => { coin.remove(); change(250); };
  };
  return (
    <Section n={3} title="Números e recompensas" when="Saldo conta até o valor novo e mostra a diferença. O prêmio resgatado voa até o saldo, de onde saiu para onde fica.">
      <div className="mb-row" style={{ justifyContent: 'space-between' }}>
        <span className="mb-pill" ref={pill} key={bump} data-bump={bump ? 1 : 0}><CoinIcon size={18} /> {shown.toLocaleString('pt-BR')}</span>
        {delta && <span className="mb-delta" key={delta.id} data-sign={delta.v > 0 ? '+' : '-'} aria-live="polite">{delta.v > 0 ? '+' : '−'}{Math.abs(delta.v)}</span>}
      </div>
      <div className="mb-row">
        <button type="button" className="mb-press" style={{ flex: 1 }} onClick={() => change(120)}>Ganhar 120</button>
        <button type="button" className="mb-press" style={{ flex: 1 }} onClick={() => change(-300)}>Gastar 300</button>
      </div>
      <div className="mb-reward" data-claimed={claimed ? 1 : 0}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}><span ref={chip} style={{ display: 'inline-flex' }}><CoinIcon size={26} /></span>Prêmio da missão · 250</span>
        <button type="button" className="mb-act" disabled={claimed} onClick={claim}>{claimed ? 'Resgatado' : 'Resgatar'}</button>
      </div>
      {claimed && <button type="button" className="mb-press" onClick={() => setClaimed(false)}>Repetir o prêmio</button>}
    </Section>
  );
}

function Life() {
  const [p, setP] = useState(0.4);
  const ready = p >= 1;
  return (
    <Section n={4} title="Vida na Home" when="Sinais que acontecem uma vez, quando algo muda de estado. Nada fica em loop.">
      <div className="mb-mission">
        <div className="mb-row" style={{ justifyContent: 'space-between' }}>
          <strong>Marque 5 gols</strong>
          {ready ? <span className="mb-ready" key="r">Pronta</span> : <span className="tabular mb-note">{Math.round(p * 5)}/5</span>}
        </div>
        <div className="mb-track"><div className="mb-fill" data-ready={ready ? 1 : 0} style={{ ['--p' as string]: p }} /></div>
      </div>
      <div className="mb-row">
        <button type="button" className="mb-press" style={{ flex: 1 }} disabled={ready} onClick={() => { const next = Math.min(1, p + 0.2); setP(next); playSound(next >= 1 ? 'achievement' : 'tap'); }}>Marcar um gol</button>
        <button type="button" className="mb-press" onClick={() => setP(0.4)}>Repetir</button>
      </div>
      <span className="mb-note">A barra enche até o ponto novo. Ao completar, o selo Pronta aparece com uma batida e a barra muda para verde.</span>
    </Section>
  );
}

export default function MotionBasicsPage() {
  useEffect(() => { installUiSounds(); }, []);
  return (
    <main className="mb-page">
      <div className="mb-inner">
        <header>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 28, letterSpacing: '.03em' }}>Prévia de movimento básico</h1>
          <p className="mb-note">Nada disto está no jogo. Teste cada parte e diga o que fica. As cerimônias maiores continuam em <a href="#animacoes" style={{ color: 'var(--ui-brand-strong)' }}>#animacoes</a>.</p>
        </header>
        <Touch />
        <Screens />
        <Numbers />
        <Life />
      </div>
    </main>
  );
}
