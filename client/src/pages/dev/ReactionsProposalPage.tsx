// Dev-only (#proposta-reacoes): bandeja e balões de Reações com estado local simulado, fora de qualquer partida.
// O placar é só um boneco do cabeçalho real, para ver de onde o balão sai.
import { useState } from 'react';
import { AppShell, Button } from '../../design-system';
import { ME, ReactionBubbles, ReactionsTray } from '../../components/game/MatchReactions';
import { DEFAULT_REACTION_SET, REACTIONS } from '../../../../shared/reactions';
import { publishMatchReaction } from '../../lib/matchReactions';

export default function ReactionsProposalPage() {
  const [rivalOnline, setRivalOnline] = useState(true);
  const [mineOnLeft, setMineOnLeft] = useState(true);
  const team = (name: string, tag: string, right: boolean) => (
    <div className={`flex-1 min-w-0 ${right ? 'text-left pl-2' : 'text-right pr-2'}`}>
      <h2 className="font-black leading-tight text-white" style={{ fontFamily: 'var(--font-display), sans-serif', fontSize: 'clamp(1rem, 4vw, 1.875rem)' }}>{name}</h2>
      <span className="text-caption font-bold tracking-wide-caps" style={{ color: tag === 'SEU TIME' ? 'var(--ui-brand)' : 'var(--ui-info)' }}>{tag}</span>
    </div>
  );
  return (
    <AppShell className="flex flex-col">
      <div className="flex-shrink-0 border-b border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] relative z-10">
        {rivalOnline && <ReactionBubbles mineOnLeft={mineOnLeft} rivalId="rival" rivalName="Bruno FC" />}
        <div className="py-3 px-3 flex items-center justify-between gap-2">
          {mineOnLeft ? team('ALICE FC', 'SEU TIME', false) : team('BRUNO FC', 'ADVERSÁRIO', false)}
          <span className="font-black text-white" style={{ fontFamily: 'var(--font-display), sans-serif', fontSize: '2rem' }}>1 · 34' · 0</span>
          {mineOnLeft ? team('BRUNO FC', 'ADVERSÁRIO', true) : team('ALICE FC', 'SEU TIME', true)}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 px-4 pt-3">
        <header>
          <h1 className="ui-title">Reações da partida</h1>
          <p className="ui-subtitle">Abra a bandeja no rodapé e toque numa reação: o balão sai do seu lado do placar. Os botões abaixo simulam o adversário.</p>
        </header>
        <div className="flex flex-wrap gap-2">
          {REACTIONS.map(r => (
            <Button key={r.id} intent="secondary" size="small" onClick={() => publishMatchReaction('rival', r.id)}>{r.label}</Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button intent="ghost" className="border border-[var(--ui-line-subtle)]" onClick={() => setMineOnLeft(v => !v)}>Meu time: {mineOnLeft ? 'à esquerda (mandante)' : 'à direita (visitante)'}</Button>
          <Button intent="ghost" className="border border-[var(--ui-line-subtle)]" onClick={() => setRivalOnline(v => !v)}>{rivalOnline ? 'Simular adversário bot' : 'Simular adversário humano'}</Button>
        </div>
      </div>
      <div className="ui-topbar py-3 px-3 border-t flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span style={{ fontFamily: 'var(--font-game), sans-serif', fontWeight: 800, letterSpacing: '0.18em', color: '#ff6b6b', fontSize: 13 }}>AO VIVO</span>
          </span>
          {rivalOnline && <ReactionsTray slots={DEFAULT_REACTION_SET} onSend={id => publishMatchReaction(ME, id)} />}
        </div>
      </div>
    </AppShell>
  );
}
