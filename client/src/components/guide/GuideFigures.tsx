// Figuras do guia "Como jogar": montadas com os componentes e a arte reais do jogo (emblemas, ícones de tática,
// mini-campo, cartas, escudos, pacotes, treinadores), com a parte importante marcada. Não são capturas de tela,
// então não envelhecem quando uma tela muda de lugar, e usam as mesmas cores e formas do jogo.
import type { CSSProperties, ReactNode } from 'react';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { FORMATIONS, PLAYERS, TACTICS, getRarityColor, type Player } from '@shared/game/gameData';
import { DRAFT_RARITY_CHANCES } from '@shared/game/engine/draft';
import type { GuideFigureKey } from '@shared/game/howToPlay';
import { ObjIcon, UI_OBJECTS, type UiObject } from '../../design-system';
import CoinIcon from '../game/CoinIcon';
import MiniPitch from '../game/draft/MiniPitch';
import { FRAME_URL, frameMask, ringGradient } from '../game/CardShield';
import PlayerCard, { cardTexture, rarityVis } from '../game/PlayerCard';
import TacticIcon from '../game/TacticIcon';
import TraitIcon from '../game/TraitIcon';

const CHAMFER = 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)';
const ROUND = { borderRadius: 999 } as const;
const PACK_NAMES: Record<string, string> = { bronze: 'Bronze', silver: 'Prata', gold: 'Ouro', legendary: 'Lendária', immortal: 'Imortal' };

/** Ícone de um item do guia a partir da chave `tipo:nome`. Cada tipo usa a arte do sistema que ele representa. */
export function GuideIcon({ icon, size = 40 }: { icon: string; size?: number }) {
  const [kind, name] = icon.split(':');
  if (kind === 'tactic') return <TacticIcon tactic={name} size={size} />;
  if (kind === 'trait') return <TraitIcon trait={name} size={size} />;
  if (kind === 'object' && (UI_OBJECTS as readonly string[]).includes(name)) return <ObjIcon name={name as UiObject} size={size - 6} />;
  const src = kind === 'pack' ? `/packs/${name}.webp` : kind === 'project' ? `/projects/${name}.webp` : kind === 'shop' ? `/shop/${name}.webp` : kind === 'role' ? `/roles/${name}.webp` : kind === 'guide' ? `/guide/${name}.webp` : null;
  if (!src) return null;
  return <img src={src} alt="" aria-hidden="true" draggable={false} decoding="async" style={{ height: size, width: 'auto', maxWidth: size + 8, objectFit: 'contain' }} />;
}

/** Marcador numerado de 2 px: aponta a parte importante da figura, sem brilho. */
function Mark({ n, className, style }: { n: number; className?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden="true" className={`absolute grid h-[22px] w-[22px] place-items-center border-2 border-[var(--ui-brand)] bg-[var(--ui-bg)] font-game text-[12px] font-bold text-[var(--ui-brand)] ${className ?? ''}`} style={{ ...ROUND, ...style }}>{n}</span>
  );
}

function Legend({ items }: { items: string[] }) {
  return (
    <ol className="m-0 flex min-w-0 list-none flex-col gap-2 p-0 text-[13px] leading-snug text-[var(--ui-text-muted)]">
      {items.map((text, index) => (
        <li key={text} className="flex items-start gap-2">
          <span aria-hidden="true" className="grid h-[20px] w-[20px] flex-none place-items-center border-2 border-[var(--ui-brand)] font-game text-[11px] font-bold text-[var(--ui-brand)]" style={ROUND}>{index + 1}</span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="m-0 text-center text-[12px] leading-snug text-[var(--ui-text-faint)]">{children}</p>;
}

function Cell({ selected, children, className }: { selected?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col items-center gap-1.5 border-2 bg-[var(--ui-bg)] px-1 py-2 ${selected ? 'border-[var(--ui-brand)]' : 'border-[var(--ui-line-subtle)]'} ${className ?? ''}`} style={{ clipPath: CHAMFER }}>
      {children}
    </div>
  );
}

const Label = ({ children, strong }: { children: ReactNode; strong?: boolean }) => (
  <span className={`text-center text-[11px] font-semibold leading-tight ${strong ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-muted)]'}`}>{children}</span>
);

const pickCard = (position: string, rarity: 'silver' | 'gold', index = 0): Player =>
  PLAYERS.filter(p => p.position === position && p.rarity === rarity && !!p.photoUrl).sort((a, b) => a.id.localeCompare(b.id))[index] ?? PLAYERS[0];

/** Recortes reais das telas do jogo (páginas dev com os componentes de verdade), com marcadores numerados. */
type ScreenDef = { src: string; ratio: number; caption: string; maxWidth?: number; marks: { x: number; y: number; text: string; exact?: boolean }[] };
/** Em 1280 px ou mais o jogo mostra o layout do PC, então a figura também (as demais telas só têm recorte do celular). */
const SCREENS: Record<string, ScreenDef & { wide?: ScreenDef }> = {
  'screen-home': { src: 'inicio', ratio: 2.022, caption: 'A tela inicial', marks: [
    { x: 93, y: 5, exact: true, text: 'A temporada em andamento e o seu ranking nela' },
    { x: 66, y: 17, exact: true, text: 'Evento principal e Mini-eventos: campanhas por tempo limitado' },
    { x: 4, y: 36, exact: true, text: 'Atalhos da esquerda: Conquistas, Histórico e Novidades (o que mudou em cada versão do jogo)' },
    { x: 96, y: 36, exact: true, text: 'Atalhos da direita: recompensa diária, Inventário e Como jogar, este guia' },
    { x: 4, y: 79, exact: true, text: 'Jogar solo começa uma campanha contra bots. Com uma campanha salva, vira Continuar' },
    { x: 4, y: 88, exact: true, text: 'Jogar multiplayer abre as salas online' },
    { x: 94, y: 94, exact: true, text: 'As abas: Loja, Álbum, Início, Rankings e Social' },
  ], wide: { src: 'inicio-pc', ratio: 750 / 1200, maxWidth: 820, caption: 'A tela inicial no computador', marks: [
    { x: 44, y: 15, exact: true, text: 'A temporada em andamento e o seu ranking nela (tecla T)' },
    { x: 78, y: 15, exact: true, text: 'Evento principal e Mini-eventos: campanhas por tempo limitado (teclas E e M)' },
    { x: 2.5, y: 47, exact: true, text: 'Atalhos da esquerda: Álbum (Catálogo, sem conta), Conquistas, Histórico e Novidades, o que mudou em cada semana do jogo' },
    { x: 97.5, y: 47, exact: true, text: 'Atalhos da direita: recompensa diária, Inventário, Rankings e Como jogar, este guia' },
    { x: 35, y: 84, exact: true, text: 'Jogar solo começa uma campanha contra bots. Com uma campanha salva, vira Continuar (tecla Enter)' },
    { x: 39, y: 92, exact: true, text: 'Jogar multiplayer abre as salas online (tecla N)' },
    { x: 63.5, y: 4, exact: true, text: 'A barra de cima leva a Início, Loja, Álbum, Rankings e Social' },
  ] } },
  'screen-difficulty': { src: 'dificuldade', ratio: 950 / 720, caption: 'Escolha da dificuldade', marks: [
    { x: 50, y: 24, text: 'Toque num emblema para escolher a dificuldade' },
    { x: 50, y: 52, text: 'O palco mostra o nível escolhido' },
    { x: 50, y: 66, text: 'Força dos bots: quanto mais barras, mais duros' },
    { x: 50, y: 79, text: 'Recompensas ao encerrar e ao ser campeão' },
    { x: 50, y: 94, text: 'Ver todas as fases mostra como os bots crescem' },
  ] },
  'screen-crest': { src: 'escudo', ratio: 648 / 720, caption: 'Nome e escudo do time', marks: [
    { x: 50, y: 40, text: 'Toque no escudo para escolher um (opcional)' },
    { x: 50, y: 87, text: 'O nome do time, com pelo menos 2 letras' },
  ] },
  'screen-coach': { src: 'treinador', ratio: 878 / 720, caption: 'Escolha do treinador', marks: [
    { x: 50, y: 20, text: 'A fileira de treinadores. Toque para ver cada um' },
    { x: 50, y: 42, text: 'O treinador escolhido, com a filosofia dele' },
    { x: 50, y: 59, text: 'Bônus base: vale em todas as partidas' },
    { x: 50, y: 70, text: 'Habilidade de jogo: vale numa situação específica' },
    { x: 50, y: 86, text: 'A árvore da filosofia e a formação preferida' },
  ] },
  'screen-formation': { src: 'formacao', ratio: 893 / 720, caption: 'Escolha da formação', marks: [
    { x: 50, y: 28, text: 'A fileira de formações. A estrela marca a preferida do treinador' },
    { x: 28, y: 63, text: 'O campo mostra as 11 vagas e a posição de cada uma' },
    { x: 85, y: 66, text: 'O perfil da formação: controle, ataque e defesa' },
    { x: 50, y: 87, text: 'Quais formações ela vence e quais a vencem' },
  ] },
  'screen-draft': { src: 'draft', ratio: 792 / 720, caption: 'O draft', marks: [
    { x: 14, y: 20, text: 'Quantas escolhas já foram e as posições que ainda faltam' },
    { x: 86, y: 21, text: 'O relógio da vez. Se acabar, o jogo escolhe a primeira opção' },
    { x: 50, y: 33, text: 'Alterna entre as opções e o seu time. As novas opções ficam no topo' },
    { x: 50, y: 60, text: 'As cartas entre as quais você escolhe' },
  ] },
  'screen-match': { src: 'partida', ratio: 1066 / 720, caption: 'A partida ao vivo', marks: [
    { x: 50, y: 4, text: 'O placar e o minuto da partida' },
    { x: 50, y: 33, text: 'O campo ao vivo, com as jogadas' },
    { x: 50, y: 57, text: 'A narração do lance em andamento' },
    { x: 50, y: 70, text: 'A lista de lances, com o minuto de cada um' },
  ] },
  'screen-round': { src: 'rodada', ratio: 1440 / 720, caption: 'A tela da competição', marks: [
    { x: 24, y: 3, text: 'A fase e a rodada. Ao lado ficam os créditos' },
    { x: 50, y: 17, text: 'A sua posição e os pontos na tabela' },
    { x: 50, y: 35, text: 'O seu jogo da rodada' },
    { x: 50, y: 43, text: 'Apostar neste jogo, com créditos' },
    { x: 72, y: 90, text: 'Jogar a rodada. No online só libera com todos prontos' },
    { x: 50, y: 97, text: 'As abas: Rodada, Tabela, Clube, Mercado e Estatísticas' },
  ] },
  'screen-bracket': { src: 'chave', ratio: 1394 / 720, caption: 'O mata-mata', marks: [
    { x: 24, y: 3, text: 'A fase do mata-mata' },
    { x: 50, y: 10, text: 'Confrontos e Histórico' },
    { x: 50, y: 25, text: 'O seu confronto da fase' },
    { x: 50, y: 41, text: 'Os outros confrontos da fase' },
    { x: 50, y: 90, text: 'Jogar a ida ou a volta' },
  ] },
  'screen-online': { src: 'online', ratio: 1394 / 720, caption: 'A sala online, antes da rodada', marks: [
    { x: 24, y: 3, text: 'A fase e a rodada da sala' },
    { x: 50, y: 28, text: 'O seu jogo da rodada' },
    { x: 50, y: 60, text: 'Jogos de outros jogadores aparecem com o nome deles' },
    { x: 14, y: 90, text: 'Pronto: quantos jogadores já marcaram' },
    { x: 72, y: 90, text: 'Jogar a rodada só libera quando todos estiverem prontos' },
  ] },
};

function ScreenFigure({ screen }: { screen: string }) {
  const wide = useMediaQuery('(min-width: 1280px)');
  const base = SCREENS[screen];
  const def = wide && base.wide ? base.wide : base;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative mx-auto w-full overflow-hidden border-2 border-[var(--ui-line-subtle)]" style={{ maxWidth: def.maxWidth ?? 330, aspectRatio: `1 / ${def.ratio}` }}>
        <img src={`/guide/screens/${def.src}.webp`} alt="" draggable={false} decoding="async" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        {def.marks.map((mark, index) => <Mark key={mark.text} n={index + 1} className="-translate-x-1/2 -translate-y-1/2" style={{ left: mark.exact ? `${mark.x}%` : mark.x > 60 ? '94%' : '6%', top: `${mark.y}%` }} />)}
      </div>
      <Legend items={def.marks.map(mark => mark.text)} />
      <Caption>{def.caption}. Recorte da tela real do jogo</Caption>
    </div>
  );
}

function CompetitionFigure() {
  const steps: { icon: string; label: string }[] = [
    { icon: 'guide:montar', label: 'Montar' }, { icon: 'guide:draft', label: 'Draft' }, { icon: 'guide:liga', label: 'Liga' },
    { icon: 'guide:mata-mata', label: 'Mata-mata' }, { icon: 'object:trofeu', label: 'Final' },
  ];
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 grid list-none grid-cols-5 gap-1.5 p-0">
        {steps.map((step, index) => (
          <li key={step.label}><Cell selected={index === 2} className="h-full"><GuideIcon icon={step.icon} size={44} /><Label>{step.label}</Label></Cell></li>
        ))}
      </ol>
      <Caption>Uma competição, do primeiro toque ao troféu</Caption>
    </div>
  );
}

function DraftFigure() {
  const player = pickCard('ST', 'gold');
  return (
    <div className="flex items-center gap-4 pl-2">
      <div className="relative flex-none" style={{ width: 128 }}>
        <PlayerCard player={player} lite scale={0.64} />
        <Mark n={1} className="-left-2 top-[4%]" />
        <Mark n={2} className="-left-2 top-[22%]" />
        <Mark n={3} className="-right-2 top-[4%]" />
      </div>
      <Legend items={['Geral: o número grande', 'Posição da carta', 'Raridade: a cor e a moldura']} />
    </div>
  );
}

/** A carta vazia de uma raridade: a moldura tingida, o anel e a textura de fundo reais, sem jogador nem dados. */
function RarityCardArt({ rarity, width }: { rarity: string; width: number }) {
  const vis = rarityVis(rarity);
  return (
    <div aria-hidden="true" className="relative flex-none" style={{ width, height: Math.round(width * 1.62) }}>
      <img src={FRAME_URL} alt="" className="absolute inset-0" style={{ width: '100%', height: '100%', objectFit: 'fill', filter: vis.frameFilter }} draggable={false} />
      <div className="absolute inset-0" style={{ ...frameMask('98% 98.5%'), background: ringGradient(vis.ring) }} />
      <div className="absolute inset-0" style={{ ...frameMask('94.5% 95.5%'), background: `linear-gradient(180deg,rgba(0,0,0,.40) 0%,rgba(0,0,0,0) 24%),linear-gradient(0deg,rgba(0,0,0,.66) 0%,rgba(0,0,0,0) 46%),url(${cardTexture(rarity)}) center/cover no-repeat` }} />
    </div>
  );
}

function RarityFigure() {
  const tiers = ['bronze', 'silver', 'gold', 'legendary', 'immortal'] as const;
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 grid list-none grid-cols-5 gap-1.5 p-0">
        {tiers.map(tier => (
          <li key={tier}>
            <Cell className="h-full">
              <RarityCardArt rarity={tier} width={52} />
              <Label strong>{PACK_NAMES[tier]}</Label>
              <span className="font-game text-[13px] font-bold" style={{ color: getRarityColor(tier) }}>{Math.round(DRAFT_RARITY_CHANCES[tier] * 100)}%</span>
            </Cell>
          </li>
        ))}
      </ol>
      <Caption>As cinco raridades e a chance de cada uma por vaga</Caption>
    </div>
  );
}

function SquadFigure() {
  const formation = FORMATIONS.find(f => f.id === '4-3-3') ?? FORMATIONS[0];
  const used = new Map<string, number>();
  // Os dois últimos ataques ficam vazios, para mostrar a vaga tracejada com a posição que ela pede.
  const players = formation.positions.map((position, index) => {
    if (index >= formation.positions.length - 2) return null;
    const nth = used.get(position.role) ?? 0;
    used.set(position.role, nth + 1);
    const found = PLAYERS.filter(p => p.position === position.role && p.rarity === 'silver' && !!p.photoUrl).sort((a, b) => a.id.localeCompare(b.id))[nth];
    return found ?? null;
  });
  return (
    <div className="flex items-center gap-4">
      <div className="flex-none"><MiniPitch formation={formation} players={players} width={150} /></div>
      <Legend items={['O número é o Geral, na cor da raridade', 'Vaga tracejada: falta um jogador nessa posição', 'Posição certa mantém o rendimento do jogador']} />
    </div>
  );
}

function MatchFigure() {
  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0">
        {TACTICS.map((tactic, index) => (
          <li key={tactic.id}><Cell selected={index === 0} className="h-full"><TacticIcon tactic={tactic.id} size={40} /><Label strong={index === 0}>{tactic.name}</Label></Cell></li>
        ))}
      </ul>
      <Caption>As seis táticas. A que está em uso fica com o contorno dourado</Caption>
    </div>
  );
}

function WalletFigure() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <Cell className="py-3"><div className="flex items-center gap-1.5"><CoinIcon size={26} /><span className="font-game text-[20px] font-bold tabular-nums text-[var(--ui-text)]">1.250</span></div><Label strong>Moedas</Label><span className="text-center text-[11px] text-[var(--ui-text-faint)]">da conta, para sempre</span></Cell>
        <Cell className="py-3"><div className="flex items-center gap-1.5"><ObjIcon name="credito" size={26} /><span className="font-game text-[20px] font-bold tabular-nums text-[var(--ui-text)]">340</span></div><Label strong>Créditos</Label><span className="text-center text-[11px] text-[var(--ui-text-faint)]">só dentro da competição</span></Cell>
      </div>
      <Caption>Os dois saldos aparecem separados no jogo</Caption>
    </div>
  );
}

export function GuideFigure({ figure }: { figure: GuideFigureKey }) {
  const isScreen = figure.startsWith('screen-');
  const content = isScreen ? <ScreenFigure screen={figure} /> : {
    competition: <CompetitionFigure />, draft: <DraftFigure />, rarity: <RarityFigure />, squad: <SquadFigure />, match: <MatchFigure />, wallet: <WalletFigure />,
  }[figure as 'competition'];
  return <div className="border-2 border-[var(--ui-line-subtle)] bg-[var(--ui-bg)] p-3" style={{ clipPath: CHAMFER }} aria-hidden={isScreen ? undefined : true}>{content}</div>;
}
