// Dev-only (#proposta-reacoes-passe): prévia da arte de 2 reações do passe da Temporada 1 (Valhalla), fora do catálogo.
// Nada aqui é ligado ao jogo: as imagens vêm de /reactions-proposal e a lista oficial segue em shared/reactions.ts.
import { AppShell } from '../../design-system';

const PROPOSALS = [
  { id: 'skal', label: 'Skål', sense: 'Viking barbudo brindando com o chifre de hidromel: "boa, respeito" ou comemoração calma depois de um gol ou de uma vitória.' },
  { id: 'corvo', label: 'Mau agouro', sense: 'Corvo de asas abertas grasnando: "vai dar ruim para você", provocação de quem sente o jogo virar.' },
] as const;
const SIZES = [96, 64, 48] as const;

function Bubble({ src, size }: { src: string; size: number }) {
  return (
    <div className="relative inline-flex rounded-2xl p-2" style={{ background: 'var(--ui-surface-2, #1a2236)', border: '1px solid var(--ui-line-subtle)' }}>
      <span aria-hidden className="absolute left-1/2 -top-1.5 h-3 w-3 -translate-x-1/2 rotate-45" style={{ background: 'var(--ui-surface-2, #1a2236)', borderLeft: '1px solid var(--ui-line-subtle)', borderTop: '1px solid var(--ui-line-subtle)' }} />
      <img src={src} alt="" style={{ height: size, width: 'auto' }} />
    </div>
  );
}

export default function ReactionsPassProposal() {
  return (
    <AppShell className="flex flex-col">
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-4 py-4">
        <header>
          <h1 className="ui-title">Reações do passe (proposta)</h1>
          <p className="ui-subtitle">Temporada 1, tema Valhalla. Arte para aprovar, ainda fora do jogo. Cada reação aparece em 96, 64 e 48 px sobre o fundo escuro e dentro de um balão.</p>
        </header>
        {PROPOSALS.map(p => {
          const src = `/reactions-proposal/${p.id}.webp`;
          return (
            <section key={p.id} className="flex flex-col gap-3 rounded-2xl p-3" style={{ background: 'var(--ui-surface-1)', border: '1px solid var(--ui-line-subtle)' }}>
              <div>
                <h2 className="font-black text-white">{p.label}</h2>
                <p className="text-caption" style={{ color: 'var(--ui-text-muted, #9aa4b8)' }}>{p.sense}</p>
              </div>
              <div className="flex flex-wrap items-end gap-4 rounded-xl p-3" style={{ background: '#0b0f1a' }}>
                {SIZES.map(s => (
                  <figure key={s} className="m-0 flex flex-col items-center gap-1">
                    <img src={src} alt={`${p.label} em ${s} px`} style={{ height: s, width: 'auto' }} />
                    <figcaption className="text-caption">{s} px</figcaption>
                  </figure>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-4 pt-2">
                {SIZES.map(s => <Bubble key={s} src={src} size={s} />)}
              </div>
            </section>
          );
        })}
      </div>
    </AppShell>
  );
}
