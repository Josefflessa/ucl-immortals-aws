// A tela "Como jogar": capítulos no mesmo fluxo em que o jogador vive, com sumário fixo e figuras do próprio jogo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildGuideChapters, type GuideBlock, type GuideChapter, type GuidePracticeTarget } from '@shared/game/howToPlay';
import { Button, PageContainer, Panel, SectionHeader } from '../../design-system';
import { GuideFigure, GuideIcon } from './GuideFigures';
import GuideTraits from './GuideTraits';
import { useGuideSeen } from './useGuideSeen';
import { TUTORIAL_MINUTES } from '@shared/game/tutorial';
import { hasDoneTutorial } from '../tutorial/TutorialDriver';

function Block({ block }: { block: GuideBlock }) {
  if (block.kind === 'p') return <p className="m-0 text-[14px] leading-relaxed text-[var(--ui-text)]">{block.text}</p>;
  if (block.kind === 'list') {
    return (
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {block.items.map(item => {
          const split = item.indexOf(': ');
          const hasLabel = split > 0 && split < 28;
          return (
            <li key={item} className="flex gap-2.5 text-[14px] leading-relaxed text-[var(--ui-text-muted)]">
              <span aria-hidden="true" className="mt-[9px] h-[6px] w-[6px] flex-none bg-[var(--ui-text-faint)]" />
              <span>{hasLabel ? <><strong className="font-semibold text-[var(--ui-text)]">{item.slice(0, split)}</strong>{item.slice(split)}</> : item}</span>
            </li>
          );
        })}
      </ul>
    );
  }
  if (block.kind === 'figure') return <GuideFigure figure={block.figure} />;
  if (block.kind === 'traits') return <GuideTraits keys={block.keys} />;
  if (block.kind === 'h') return <h3 className="m-0 mt-2 border-t border-[var(--ui-line-subtle)] pt-4 font-display text-[16px] uppercase leading-tight text-[var(--ui-text)]">{block.text}</h3>;
  if (block.kind === 'items') {
    return (
      <div className="flex flex-col gap-2">
        {block.heading && <h3 className="m-0 text-[12px] font-bold uppercase leading-snug tracking-wide text-[var(--ui-text)]">{block.heading}</h3>}
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 xl:grid xl:grid-cols-2">
          {block.items.map(item => (
            <li key={item.title} className="flex items-center gap-3 border-2 border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] p-2" style={{ clipPath: 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)' }}>
              <span className="grid h-[48px] w-[48px] flex-none place-items-center"><GuideIcon icon={item.icon} size={44} /></span>
              <span className="min-w-0 text-[13px] leading-snug text-[var(--ui-text-muted)]"><strong className="block text-[14px] font-semibold text-[var(--ui-text)]">{item.title}</strong>{item.text}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return <p className="m-0 border-l-2 border-[var(--ui-brand)] bg-[var(--ui-bg)] px-3 py-2 text-[13px] leading-relaxed text-[var(--ui-text-muted)]"><strong className="text-[var(--ui-text)]">Dica. </strong>{block.text}</p>;
}

function Chapter({ chapter, next, updated, onPractice, onGo }: { chapter: GuideChapter; next?: GuideChapter; updated: boolean; onPractice: (target: GuidePracticeTarget) => void; onGo: (id: string) => void }) {
  return (
    <Panel id={`guia-${chapter.id}`} className="scroll-mt-[72px]" data-guide-chapter={chapter.id}>
      <div className="flex flex-col gap-4 p-4">
        <header className="flex items-start gap-3">
          <span aria-hidden="true" className="grid h-9 w-9 flex-none place-items-center border-2 border-[var(--ui-brand)] font-game text-[16px] font-bold text-[var(--ui-brand)]" style={{ clipPath: 'polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)' }}>{chapter.number}</span>
          <div className="min-w-0 flex-1">
            <h2 className="m-0 flex flex-wrap items-center gap-2 font-display text-[20px] uppercase leading-tight text-[var(--ui-text)]">
              {chapter.title}
              {updated && <span className="border border-[var(--ui-brand)] px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-wide text-[var(--ui-brand)]">Atualizado</span>}
            </h2>
            <p className="m-0 mt-1 text-[13px] leading-snug text-[var(--ui-text-muted)]">{chapter.lead}</p>
          </div>
        </header>
        <div className="flex flex-col gap-3">{chapter.blocks.map((block, index) => <Block key={index} block={block} />)}</div>
        {(chapter.practice || next) && (
          <div className="flex flex-wrap items-center gap-2">
            {chapter.practice && <Button intent="secondary" onClick={() => onPractice(chapter.practice!.target)}>{chapter.practice.label}</Button>}
            {next && <Button intent="ghost" className="border border-[var(--ui-line-subtle)]" onClick={() => onGo(next.id)}>Próximo: {next.title} →</Button>}
          </div>
        )}
      </div>
    </Panel>
  );
}

const NO_HIDE: GuidePracticeTarget[] = [];

/** O convite no topo do guia: a partida de treino. Sem `onStart`, a partida ainda não existe e o botão fica apagado. */
function TrainingCta({ onStart }: { onStart?: () => void }) {
  return (
    <Panel tone="accent" className="mb-4">
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h2 className="m-0 font-display text-[20px] uppercase leading-tight text-[var(--ui-text)]">Partida de treino</h2>
          <p className="m-0 mt-1 text-[13px] leading-snug text-[var(--ui-text-muted)]">{`Uma competição pequena e guiada, de uns ${TUTORIAL_MINUTES} minutos, que mostra cada botão na prática. Nada dela vai para a sua conta.`}</p>
        </div>
        <Button intent="primary" size="large" block disabled={!onStart} onClick={onStart}>{onStart ? (hasDoneTutorial() ? 'Refazer a partida de treino' : 'Fazer a partida de treino') : 'Partida de treino em breve'}</Button>
      </div>
    </Panel>
  );
}

export default function GuideView({ onPractice, hidePractice = NO_HIDE, onStartTutorial }: { onPractice: (target: GuidePracticeTarget) => void; hidePractice?: GuidePracticeTarget[]; onStartTutorial?: () => void }) {
  const chapters = useMemo(() => buildGuideChapters().map(chapter => (chapter.practice && hidePractice.includes(chapter.practice.target) ? { ...chapter, practice: undefined } : chapter)), [hidePractice]);
  const { updated, markAllSeen } = useGuideSeen();
  const [active, setActive] = useState(chapters[0].id);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    markAllSeen();
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActive((visible.target as HTMLElement).dataset.guideChapter ?? chapters[0].id);
    }, { rootMargin: '-80px 0px -60% 0px' });
    document.querySelectorAll('[data-guide-chapter]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [chapters, markAllSeen]);

  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);

  const go = (id: string) => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`guia-${id}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <PageContainer narrow className="xl:grid xl:max-w-none xl:grid-cols-[280px_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr] xl:items-start xl:gap-x-10">
      <div className="xl:col-span-2"><SectionHeader title="Como jogar" description="Tudo o que existe no jogo, na ordem em que você vive." /></div>
      <div className="xl:col-start-1 xl:row-start-2"><TrainingCta onStart={onStartTutorial} /></div>
      <nav ref={navRef} aria-label="Capítulos" className="sticky top-0 z-10 -mx-4 mb-4 flex gap-1.5 overflow-x-auto border-b border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] px-4 py-2 [scrollbar-width:none] xl:col-start-1 xl:row-start-3 xl:top-[104px] xl:mx-0 xl:mb-0 xl:max-h-[calc(100vh-128px)] xl:flex-col xl:gap-1 xl:overflow-y-auto xl:border-b-0 xl:bg-transparent xl:p-0">
        {chapters.map(chapter => (
          <button key={chapter.id} type="button" onClick={() => go(chapter.id)} aria-current={active === chapter.id ? 'true' : undefined}
            className={`relative flex h-11 flex-none items-center gap-1.5 border-2 px-3 text-[12px] font-bold uppercase tracking-wide xl:h-auto xl:min-h-11 xl:w-full xl:py-2 xl:text-left xl:hover:border-[var(--ui-line-strong)] xl:focus-visible:outline-2 xl:focus-visible:outline-[var(--ui-focus)] ${active === chapter.id ? 'border-[var(--ui-brand)] text-[var(--ui-text)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]'}`}>
            <span className="font-game">{chapter.number}</span>{chapter.title}
            {updated.includes(chapter.id) && <span aria-label="Atualizado" className="absolute -right-1 -top-1 h-2.5 w-2.5 bg-[var(--ui-brand)]" style={{ borderRadius: 999 }} />}
          </button>
        ))}
      </nav>
      <div className="flex flex-col gap-4 pb-28 xl:col-start-2 xl:row-span-2 xl:row-start-2 xl:max-w-[1000px] xl:pb-10 2xl:max-w-[1180px]">
        {chapters.map((chapter, index) => <Chapter key={chapter.id} chapter={chapter} next={chapters[index + 1]} updated={updated.includes(chapter.id)} onPractice={onPractice} onGo={go} />)}
      </div>
    </PageContainer>
  );
}
