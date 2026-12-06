// UCL Immortals — the prizes of a season's ranking: the champion on top with everything it wins, second and third
// side by side, then the rest of the top 10 as a table, and the rules. Rules: shared/game/seasons.ts.

import { useState, type ReactNode } from 'react';
import { Check, Gift, Medal, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { Button, ObjIcon } from '../../design-system';
import { FrameImage } from '../account/AvatarFrame';
import { CoinAmount, ItemArt } from '../album/AlbumPieces';
import PlayerCard from '../game/PlayerCard';
import { getProfileCover } from '../../lib/profileCovers';
import { ALL_UNIQUE_CARDS } from '@shared/game/gameData';
import { ALBUM_TIER_META, type AlbumPackTier } from '@shared/game/album';
import { AVATAR_FRAME_BY_KEY } from '@shared/game/events';
import { seasonPrize, SEASON_PRIZE_POSITIONS, SEASON_THEMES, type SeasonPrize } from '@shared/game/seasons';
import { useAccount, type SeasonRewardEntry } from '../../contexts/AccountContext';
import { useAlbum } from '../../contexts/AlbumContext';
import { cn } from '../../lib/utils';

const PODIUM = [
  { label: 'Campeão', color: '#E9C46A' },
  { label: 'Vice', color: '#C9D1DE' },
  { label: '3º lugar', color: '#D08A55' },
] as const;

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
}

function packEntries(prize: SeasonPrize): [AlbumPackTier, number][] {
  return (Object.entries(prize.packs) as [AlbumPackTier, number][]).filter(([, quantity]) => quantity > 0);
}

/** Coins and packs of a prize, in one line. */
function PrizeBasics({ prize, art = 52 }: { prize: SeasonPrize; art?: number }) {
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      <CoinAmount value={prize.coins} size={16} className="pb-1 text-lg" />
      {packEntries(prize).map(([tier, quantity]) => (
        <span key={tier} className="flex items-end gap-1.5">
          <ItemArt itemKey={`pack:${tier}`} height={art} />
          <span className="pb-1 text-caption font-bold leading-none" style={{ color: ALBUM_TIER_META[tier].color }}>{quantity}× {ALBUM_TIER_META[tier].label}</span>
        </span>
      ))}
    </div>
  );
}

/** One exclusive: its art on a fixed stage, with a small label and its name. */
function Exclusive({ label, name, children, className }: { label: string; name: string; children: ReactNode; className?: string }) {
  return (
    <figure className={cn('flex min-w-0 flex-col items-center gap-2 text-center', className)}>
      <div className="grid min-h-[104px] w-full place-items-center">{children}</div>
      <figcaption className="leading-tight">
        <span className="block text-micro font-black uppercase tracking-widest text-[var(--ui-text-faint)]">{label}</span>
        <span className="block text-xs font-bold text-[var(--ui-text)]">{name}</span>
      </figcaption>
    </figure>
  );
}

function exclusivesOf(season: number, prize: SeasonPrize) {
  const theme = SEASON_THEMES[season];
  return {
    card: theme && prize.card ? ALL_UNIQUE_CARDS.find(item => item.id === theme.cardId) : undefined,
    frame: theme && prize.frame ? AVATAR_FRAME_BY_KEY.get(theme.frameKey) : undefined,
    cover: theme && prize.cover ? getProfileCover(theme.coverKey) : undefined,
  };
}

function FrameArt({ frameKey, size }: { frameKey: string; size: number }) {
  return <span className="relative block" style={{ width: size, height: size }}><FrameImage frameKey={frameKey} className="absolute inset-0 size-full" /></span>;
}

function CoverArt({ src, width }: { src: string; width: number }) {
  return <img src={src} alt="" draggable={false} className="rounded-lg border border-white/10 object-cover" style={{ width, height: Math.round(width * 0.7) }} />;
}

function RankBadge({ position, color }: { position: number; color: string }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-xl border font-display text-xl leading-none" style={{ color, borderColor: `${color}66`, background: `${color}14` }}>{position}º</span>;
}

/** First place: the whole prize laid out on one panel. */
function ChampionPanel({ season }: { season: number }) {
  const prize = seasonPrize(1)!;
  const { color, label } = PODIUM[0];
  const { card, frame, cover } = exclusivesOf(season, prize);
  return (
    <section className="space-y-4 rounded-2xl border bg-[var(--ui-surface-1)] p-4" style={{ borderColor: `${color}77` }} aria-label="Prêmio do campeão">
      <header className="flex items-center gap-3">
        <RankBadge position={1} color={color} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-caption font-black uppercase tracking-wide-caps" style={{ color }}><Trophy size={14} aria-hidden="true" />{label}</p>
        </div>
      </header>
      <PrizeBasics prize={prize} art={58} />
      {card || frame || cover ? (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t border-[var(--ui-line-subtle)] pt-4">
          {card ? (
            <Exclusive label="Carta Única" name={card.shortName} className="w-[152px]">
              <div className="pointer-events-none"><PlayerCard player={card} scale={0.7} /></div>
            </Exclusive>
          ) : <span />}
          <div className="grid gap-4">
            {frame ? <Exclusive label="Moldura" name={frame.name}><FrameArt frameKey={frame.key} size={104} /></Exclusive> : null}
            {cover ? <Exclusive label="Fundo de perfil" name={cover.name}><CoverArt src={cover.src} width={132} /></Exclusive> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Second and third place: a compact card each. */
function RunnerUpPanel({ season, position }: { season: number; position: 2 | 3 }) {
  const prize = seasonPrize(position)!;
  const { color, label } = PODIUM[position - 1];
  const { frame, cover } = exclusivesOf(season, prize);
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-[var(--ui-surface-1)] p-3" style={{ borderColor: `${color}55` }} aria-label={`Prêmio do ${position}º lugar`}>
      <header className="flex items-center gap-2.5">
        <RankBadge position={position} color={color} />
        <p className="text-caption font-black uppercase tracking-wide-caps" style={{ color }}>{label}</p>
      </header>
      <CoinAmount value={prize.coins} size={14} className="text-base" />
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        {packEntries(prize).map(([tier, quantity]) => (
          <span key={tier} className="flex items-end gap-1">
            <ItemArt itemKey={`pack:${tier}`} height={40} />
            <span className="pb-0.5 text-micro font-bold leading-none" style={{ color: ALBUM_TIER_META[tier].color }}>{quantity}×</span>
          </span>
        ))}
      </div>
      {frame || cover ? (
        <div className="grid grid-cols-1 gap-3 border-t border-[var(--ui-line-subtle)] pt-3">
          {frame ? <Exclusive label="Moldura" name={frame.name}><FrameArt frameKey={frame.key} size={84} /></Exclusive> : null}
          {cover ? <Exclusive label="Fundo de perfil" name={cover.name}><CoverArt src={cover.src} width={104} /></Exclusive> : null}
        </div>
      ) : null}
    </section>
  );
}

function ClaimPanel({ season, reward, onClaimed }: { season: number; reward: SeasonRewardEntry; onClaimed: (reward: SeasonRewardEntry) => void }) {
  const { claimSeasonReward } = useAccount();
  const { refresh: refreshAlbum } = useAlbum();
  const [busy, setBusy] = useState(false);
  const claimed = reward.claimed_at !== null;
  const claim = async () => {
    setBusy(true);
    try {
      const next = await claimSeasonReward(season);
      onClaimed(next);
      void refreshAlbum();
      toast.success('Prêmios da temporada resgatados!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível resgatar os prêmios.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-[var(--ui-brand)]/45 bg-[var(--ui-brand-soft)] p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ObjIcon name="presente" size={34} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-none text-[var(--ui-text)]">Você terminou em {reward.position}º</p>
          <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{claimed ? `Prêmios resgatados em ${formatDay(reward.claimed_at!)}.` : 'Os prêmios ficam guardados até você resgatar.'}</p>
        </div>
      </div>
      {claimed
        ? <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ui-success)]"><Check size={16} aria-hidden="true" />Resgatado</span>
        : <Button type="button" intent="primary" disabled={busy} onClick={() => { void claim(); }} className="min-h-10 w-full shrink-0 px-4 sm:w-auto">{busy ? 'Resgatando…' : 'Resgatar prêmios'}</Button>}
    </section>
  );
}

function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <h3 className="flex items-center gap-2 text-label font-black uppercase tracking-widest text-[var(--ui-text-soft)]">{icon}{children}</h3>;
}

/** Everything about the prizes of a season. */
export default function SeasonPrizes({ season, reward, onClaimed }: {
  season: number;
  reward: SeasonRewardEntry | null;
  onClaimed: (reward: SeasonRewardEntry) => void;
}) {
  const lowerRows: { range: string; position: number }[] = [
    { range: '4º e 5º', position: 4 },
    { range: '6º ao 10º', position: SEASON_PRIZE_POSITIONS },
  ];
  return (
    <div className="space-y-6 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-8 xl:gap-y-6 xl:space-y-0">
      {reward ? <div className="xl:col-span-2"><ClaimPanel season={season} reward={reward} onClaimed={onClaimed} /></div> : null}

      <p className="text-sm leading-relaxed text-[var(--ui-text-muted)] xl:col-span-2">
        O prêmio vai para o Top 10 do ranking geral de pontos da temporada. Depois que a temporada terminar, não será mais possível obtê-los.
      </p>

      <div className="space-y-3 xl:col-span-2 xl:grid xl:grid-cols-[1fr_1.2fr_1fr] xl:items-start xl:gap-x-5 xl:gap-y-3 xl:space-y-0">
        <div className="xl:col-span-3"><SectionTitle icon={<Trophy size={14} aria-hidden="true" />}>Pódio</SectionTitle></div>
        <div className="xl:order-2"><ChampionPanel season={season} /></div>
        <div className="grid grid-cols-2 items-start gap-3 xl:contents">
          <div className="xl:order-1"><RunnerUpPanel season={season} position={2} /></div>
          <div className="xl:order-3"><RunnerUpPanel season={season} position={3} /></div>
        </div>
      </div>

      <div className="space-y-3">
        <SectionTitle icon={<Medal size={14} aria-hidden="true" />}>Do 4º ao 10º</SectionTitle>
        <ul className="divide-y divide-[var(--ui-line-subtle)] overflow-hidden rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)]">
          {lowerRows.map(row => {
            const prize = seasonPrize(row.position)!;
            return (
              <li key={row.range} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="w-[76px] font-display text-lg leading-none text-[var(--ui-text)]">{row.range}</span>
                <CoinAmount value={prize.coins} size={14} className="text-sm" />
                <span className="flex flex-wrap items-end gap-3">
                  {packEntries(prize).map(([tier, quantity]) => (
                    <span key={tier} className="flex items-end gap-1">
                      <ItemArt itemKey={`pack:${tier}`} height={34} />
                      <span className="pb-0.5 text-micro font-bold leading-none" style={{ color: ALBUM_TIER_META[tier].color }}>{quantity}× {ALBUM_TIER_META[tier].label}</span>
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <details className="group rounded-2xl xl:hidden border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-label font-black uppercase tracking-widest text-[var(--ui-text-soft)]">
          <Gift size={14} aria-hidden="true" />Como funciona
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ui-text-muted)]">
          <li>Vale só o ranking geral de pontos: cada competição concluída na temporada soma pontos pela fase alcançada e pela dificuldade.</li>
          <li>{season === 0 ? 'A Temporada 0 conta todas as competições concluídas até o fim dela.' : 'Cada temporada dura cerca de 45 dias e vira à meia-noite (horário de Brasília), ora no dia 1, ora no dia 15.'}</li>
          <li>No fim, o Top 10 é fixado e você resgata seus prêmios aqui. Só perfis públicos concorrem.</li>
          <li>Em caso de empate nos pontos, fica à frente quem tem mais títulos e depois mais competições pontuadas.</li>
        </ul>
      </details>

      {/* PC: o "Como funciona" fica sempre aberto, num painel ao lado da tabela, em vez de um cartão recolhido sozinho. */}
      <section aria-label="Como funciona" className="hidden space-y-3 xl:block">
        <SectionTitle icon={<Gift size={14} aria-hidden="true" />}>Como funciona</SectionTitle>
        <div className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
  <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ui-text-muted)]">
    <li>Vale só o ranking geral de pontos: cada competição concluída na temporada soma pontos pela fase alcançada e pela dificuldade.</li>
    <li>{season === 0 ? 'A Temporada 0 conta todas as competições concluídas até o fim dela.' : 'Cada temporada dura cerca de 45 dias e vira à meia-noite (horário de Brasília), ora no dia 1, ora no dia 15.'}</li>
    <li>No fim, o Top 10 é fixado e você resgata seus prêmios aqui. Só perfis públicos concorrem.</li>
    <li>Em caso de empate nos pontos, fica à frente quem tem mais títulos e depois mais competições pontuadas.</li>
  </ul>
        </div>
      </section>
    </div>
  );
}
