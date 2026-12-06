import { describe, expect, it } from 'vitest';
import type { MatchEvent, Team } from '../engine/teamModel';
import { generateBotTeam } from '../engine/bots';
import { FORMATIONS } from '../gameData';
import { INJURY_KINDS, INJURY_VARIANTS, type InjuryKind, type InjuryVariant } from '../injuries';
import { seededRandom, withRandomSource } from '../random';
import { kickoffPositions } from './flow';
import { BALL_SLOT, PITCH_LENGTH, PITCH_WIDTH, roleOfSlot, slotBase, type PitchSides, type Side } from './geometry';
import { CUT_SNAP_MS, MAX_BALL_SPEED, MAX_PLAYER_SPEED } from './motion';
import { buildInjuryTimeline, INJURY_ARRIVAL_MS, INJURY_END_MS } from './injury';
import { createPositionBuffer, sampleTimeline } from './timeline';

const STEP = 20;

function setup(f: number) {
  const [home, away] = withRandomSource(seededRandom(500 + f), () => [generateBotTeam('Casa', 0.9), generateBotTeam('Fora', 0.9)]) as [Team, Team];
  home.formationId = FORMATIONS[f].id;
  away.formationId = FORMATIONS[(f + 3) % FORMATIONS.length].id;
  const sides: PitchSides = {
    left: { teamId: home.id, playerIds: home.players.slice(0, 11).map(p => p.id), formationId: home.formationId },
    right: { teamId: away.id, playerIds: away.players.slice(0, 11).map(p => p.id), formationId: away.formationId },
  };
  return { home, away, sides };
}

const cases: { kind: InjuryKind; variant: InjuryVariant }[] = INJURY_KINDS.flatMap(kind => (INJURY_VARIANTS[kind] as readonly InjuryVariant[]).map(variant => ({ kind, variant })));

describe('lesão — a cena do campo', () => {
  it('toda variante, nos dois lados, em todas as formações, inclusive goleiro, respeita velocidades, limites e relógio', () => {
    const issues: string[] = [];
    let n = 0;
    for (let f = 0; f < FORMATIONS.length; f++) {
      const { home, away, sides } = setup(f);
      cases.forEach(({ kind, variant }, i) => {
        for (const hurtSide of ['left', 'right'] as Side[]) {
          // Every fourth case hurts the keeper (slot 0 of the side), the others an outfield player.
          const keeper = i % 4 === 0;
          const entry = (i + f) % 3 === 0 ? 'cut' : 'fade';
          const team = hurtSide === 'left' ? home : away;
          const player = keeper ? team.players.find(p => p.position === 'GK') ?? team.players[0] : team.players[3 + (i % 5)];
          const event: MatchEvent = { minute: 30, type: 'injury', description: '', teamId: team.id, playerId: player.id, injuryKind: kind, injuryVariant: variant };
          const sentOff = new Set<number>(i % 5 === 0 ? [slotBase(hurtSide === 'left' ? 'right' : 'left') + 4] : []);
          const tag = `${kind}/${variant}${keeper ? '/gk' : ''} ${hurtSide}-hurt ${FORMATIONS[f].id} ${entry}`;
          const r = buildInjuryTimeline({ sides, event, kind, variant, prev: kickoffPositions(sides, 'left'), sentOff, entry, seed: f * 991 + i * 29 + (hurtSide === 'left' ? 1 : 2) });
          n++;
          expect(r.timeline.duration, tag).toBe(INJURY_END_MS);
          const a = createPositionBuffer();
          const b = createPositionBuffer();
          const skip = entry === 'cut' ? CUT_SNAP_MS + STEP : 0;
          for (let t = 0; t + STEP <= INJURY_END_MS; t += STEP) {
            sampleTimeline(r.timeline, t, a);
            sampleTimeline(r.timeline, t + STEP, b);
            if (t < skip) continue;
            for (let s = 0; s <= BALL_SLOT; s++) {
              if (sentOff.has(s)) continue;
              const x = b[s * 3], y = b[s * 3 + 1];
              if (x < -3 || x > PITCH_LENGTH + 3 || y < -3 || y > PITCH_WIDTH + 3) issues.push(`fora do campo: slot ${s} t=${t} (${x.toFixed(1)},${y.toFixed(1)}) ${tag}`);
              const v = (Math.hypot(b[s * 3] - a[s * 3], b[s * 3 + 1] - a[s * 3 + 1]) / STEP) * 1000;
              const limit = s === BALL_SLOT ? MAX_BALL_SPEED : MAX_PLAYER_SPEED + 0.6;
              if (v > limit) issues.push(`rápido demais: slot ${s} ${v.toFixed(1)} m/s t=${t} ${tag}`);
              if (s === BALL_SLOT && b[s * 3 + 2] < -0.01) issues.push(`bola abaixo do chão t=${t} ${tag}`);
            }
          }
          // Nobody trudges before the moment: the hurt player and his rival move at a running pace on the way in.
          if (entry === 'fade') {
            const p0 = createPositionBuffer();
            const p1 = createPositionBuffer();
            sampleTimeline(r.timeline, 700, p0);
            sampleTimeline(r.timeline, 2000, p1);
            for (const slot of [r.injuredSlot, r.opponentSlot]) {
              if (slot < 0) continue;
              const v = (Math.hypot(p1[slot * 3] - p0[slot * 3], p1[slot * 3 + 1] - p0[slot * 3 + 1]) / 1300) * 1000;
              if (v < 3.8) issues.push(`devagar demais na entrada (${v.toFixed(1)} m/s, slot ${slot}): ${tag}`);
            }
          }
          if (!r.beats.some(beat => beat.kind === 'fall' && beat.slot === r.injuredSlot)) issues.push(`o lesionado não cai: ${tag}`);
          if (!r.beats.some(beat => beat.kind === 'contact' && beat.icon && beat.label)) issues.push(`sem ícone e legenda no momento: ${tag}`);
          const stamp = r.beats.find(beat => beat.kind === 'injury');
          if (!stamp || stamp.slot !== r.injuredSlot || stamp.t < INJURY_ARRIVAL_MS - 100) issues.push(`selo fora da etapa 3: ${tag}`);
          if (!keeper && r.cast.length < 2) issues.push(`elenco incompleto: ${tag}`);
          if (keeper && roleOfSlot(sides, r.injuredSlot) !== 'GK') issues.push(`goleiro não é o lesionado: ${tag}`);
        }
      });
    }
    expect(n).toBeGreaterThan(90);
    const unique = Array.from(new Set(issues.map(i => i.replace(/ t=\d+/, '').replace(/ [\d.]+ m\/s/, ''))));
    expect(unique.slice(0, 80)).toEqual([]);
  });
});
