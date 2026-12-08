// Sala de espera da partida online (padrão e personalizada): o código para chamar os amigos, os jogadores com a aparência da conta e as regras da sala.
import { useState, type ReactNode } from 'react';
import { Check, Copy, Crown, Plus, Users } from 'lucide-react';
import { describeRuleSet, type RuleSet } from '@shared/game/ruleset';
import { MAX_ONLINE_PLAYERS } from '@shared/game/competition';
import { DIFFICULTY_LEVELS } from '@shared/game/gameData';
import type { RoomPlayer } from '../../contexts/game/state';
import { Badge, Button, FixedActionBar } from '../../design-system';
import DifficultyEmblem from './DifficultyEmblem';
import AccountAvatar from '../account/AccountAvatar';
import StyledName from '../account/StyledName';
import { ProfileCoverLayer, profileCoverStyle } from '../account/ProfileLook';

interface RoomLobbyProps {
  roomCode: string;
  players: RoomPlayer[];
  hostId: string | null;
  socketId: string | null;
  isHost: boolean;
  ruleSet: RuleSet | null;
  formatSummary: string;
  difficulty: string;
  /** Só quem tem conta convida amigos. */
  canInvite: boolean;
  onInvite: () => void;
  onEditRules: () => void;
  onStart: () => void;
  /** Menu da sala (copiar, transferir, remover, sair). */
  menu: ReactNode;
}

const MIN_PLAYERS = 2;
/** Vagas vazias à mostra: as que faltam para começar e mais uma, para a sala não parecer cheia. */
const EXTRA_SLOTS = 1;

export default function RoomLobby({ roomCode, players, hostId, socketId, isHost, ruleSet, formatSummary, difficulty, canInvite, onInvite, onEditRules, onStart, menu }: RoomLobbyProps) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Sem permissão da área de transferência o código continua à vista.
    }
  };
  const level = DIFFICULTY_LEVELS.find(item => item.id === difficulty) ?? DIFFICULTY_LEVELS[0];
  const missing = Math.max(0, MIN_PLAYERS - players.length);
  const start = (
    <div className="flex w-full flex-col gap-2">
      <Button type="button" intent="primary" size="large" onClick={onStart} disabled={missing > 0} className="w-full">Iniciar competição</Button>
      {missing > 0 ? <p className="text-center text-[13px] text-[var(--ui-text-muted)]">Falta {missing} {missing === 1 ? 'jogador' : 'jogadores'} para começar.</p> : null}
    </div>
  );
  const empty = Math.min(MAX_ONLINE_PLAYERS - players.length, missing + EXTRA_SLOTS);

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-center gap-5 px-4 py-8 max-lg:pb-36">
      {/* Código: um ingresso dourado, com o código grande para ler de longe e ditar para os amigos. */}
      <section className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-[var(--ui-brand)]/35 bg-[linear-gradient(105deg,rgba(201,168,76,0.16),rgba(201,168,76,0.03)_55%,transparent)] p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold uppercase tracking-wide-caps text-[var(--ui-brand)]">Código da sala</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span aria-label={`Código ${roomCode.split('').join(' ')}`} className="text-[3.25rem] leading-none tracking-[0.18em] text-[var(--ui-text)] sm:text-[4.25rem]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{roomCode}</span>
            <Button type="button" intent="secondary" onClick={copy} className="min-h-11">
              {copied ? <Check size={16} className="text-[var(--ui-success)]" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? 'Copiado' : 'Copiar código'}
            </Button>
          </div>
        </div>
        {menu}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section aria-label="Jogadores">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[1.6rem] leading-none text-[var(--ui-text)]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>
              Jogadores <span className="text-[var(--ui-brand)]">{players.length}</span><span className="text-[var(--ui-text-faint)]">/{MAX_ONLINE_PLAYERS}</span>
            </h2>
            {isHost && canInvite ? <Button type="button" intent="secondary" size="small" onClick={onInvite}><Users size={15} aria-hidden="true" /> Convidar amigos</Button> : null}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 lg:grid-cols-3">
            {players.map(player => {
              const profile = player.profile;
              const isMe = player.socketId === socketId;
              return (
                <div key={player.id} className="relative isolate flex min-h-44 flex-col items-center justify-center gap-2.5 overflow-hidden rounded-2xl border border-[var(--ui-line-strong)] bg-[var(--ui-surface-2)] px-3 pb-5 pt-9 text-center" style={profile?.coverKey || profile?.coverUrl ? profileCoverStyle(profile.coverKey ?? '', profile.coverUrl) : undefined}>
                  {profile?.coverKey ? <ProfileCoverLayer coverKey={profile.coverKey} coverUrl={profile.coverUrl} /> : null}
                  {profile ? <AccountAvatar name={player.name} avatarKey={profile.avatarKey} avatarUrl={profile.avatarUrl} backgroundKey={profile.avatarBackgroundKey} frameKey={profile.avatarFrameKey} sizeClassName="size-20" /> : null}
                  <div className="-mt-2 max-w-full">
                    <div className="truncate text-[1.1rem] font-bold leading-tight text-[var(--ui-text)]">
                      {profile?.nameStyleKey ? <StyledName name={player.name} styleKey={profile.nameStyleKey} size="sm" /> : player.name}
                    </div>
                    {isMe || player.id === hostId ? (
                      <div className="mt-[26px] flex flex-wrap items-center justify-center gap-1.5">
                        {player.id === hostId ? <Badge tone="brand"><Crown size={12} aria-hidden="true" /> Anfitrião</Badge> : null}
                        {isMe ? <Badge>Você</Badge> : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {Array.from({ length: empty }, (_, index) => (
              <div key={index} className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--ui-line-strong)] px-3 text-center text-[13px] text-[var(--ui-text-muted)]">
                <span className="flex size-12 items-center justify-center rounded-full border border-dashed border-[var(--ui-line-strong)]"><Plus size={18} aria-hidden="true" /></span>
                Vaga aberta
              </div>
            ))}
          </div>
        </section>

        <aside aria-label="Regras da sala" className="flex flex-col gap-3 lg:sticky lg:top-6">
          <div className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4">
            <h2 className="text-[1.6rem] leading-none text-[var(--ui-text)]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{ruleSet ? 'Regras personalizadas' : 'Regras da sala'}</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--ui-text-muted)]">{formatSummary}</p>
            <div className="mt-3 flex flex-col gap-2">
              <div className="flex items-center gap-3 rounded-xl bg-[var(--ui-surface-2)] px-3 py-2.5">
                <DifficultyEmblem difficulty={difficulty} size={48} />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wide-caps text-[var(--ui-text-muted)]">Dificuldade dos bots</div>
                  <div className="text-[1.35rem] leading-tight text-[var(--ui-brand)]" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{level.name}</div>
                </div>
              </div>
            </div>
            {ruleSet ? (
              <>
                <ul className="mt-4 flex flex-col gap-2 border-t border-[var(--ui-line-subtle)] pt-4 text-[13.5px] text-[var(--ui-text-soft)]">
                  {describeRuleSet(ruleSet).lines.map(line => (
                    <li key={line} className="flex gap-2.5"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--ui-brand)]" aria-hidden="true" />{line}</li>
                  ))}
                </ul>
                <p className="mt-4 rounded-lg bg-[var(--ui-surface-2)] px-3 py-2 text-[12.5px] text-[var(--ui-text-muted)]">Só diversão: não vale ranking, conquistas nem recompensas.</p>
              </>
            ) : null}
            {isHost && ruleSet ? <Button type="button" intent="secondary" onClick={onEditRules} className="mt-4 w-full">Mudar as regras</Button> : null}
          </div>

          {isHost ? <div className="hidden lg:block">{start}</div> : (
            <p className="flex items-center justify-center gap-2.5 rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] px-4 py-3.5 text-[14px] font-semibold text-[var(--ui-text-muted)]">
              <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-[var(--ui-brand)] border-t-transparent" aria-hidden="true" />
              Aguardando o anfitrião iniciar
            </p>
          )}
        </aside>
      </div>
      {/* No celular o botão acompanha a rolagem, preso embaixo. */}
      {isHost ? <FixedActionBar className="lg:hidden">{start}</FixedActionBar> : null}
    </div>
  );
}
