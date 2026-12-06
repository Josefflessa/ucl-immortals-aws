/**
 * The three beats an injury is narrated with on the match screen: the move that ends in it (stage 1),
 * the fall and the medics running on (stage 2) and the line the feed shows (stage 3). Built from the
 * play the engine recorded (its kind and variant), so the words match the picture the live pitch
 * plays. Every choice is drawn from a source seeded by the event, so the same match reads the same
 * on every device and on every replay.
 */
import type { MatchEvent, Team } from './engine/teamModel';
import { injuryKindOf, injuryVariantFor, isInjuryVariantOf, type InjuryKind, type InjuryVariant } from './injuries';
import { seededRandom, seedFromString } from './random';

export interface InjuryNarration {
  kind: InjuryKind;
  variant: InjuryVariant;
  injuredId?: string;
  /** The rival in the play (a card id), when there is one. */
  opponentId?: string;
  injuredTeamId: string;
  buildUp: string;
  attempt: string;
  reveal: string;
}

interface Names { V: string; O: string; T: string; U: string }
type Lines = { buildUp: string[]; attempt: string[] };

/** The words of each variant of each kind: V the hurt player, O the rival, T his team, U theirs. */
function linesFor(kind: InjuryKind, variant: InjuryVariant, n: Names): Lines {
  const { V, O, T, U } = n;
  switch (`${kind}/${variant}`) {
    case 'contact/slide': return {
      buildUp: [
        `⚡ ${V} arranca com a bola pelo meio, e ${O} vem correndo atrás...`,
        `🏃 ${V} conduz sob pressão de ${U}, com ${O} cada vez mais perto...`,
        `💨 Transição de ${T}! ${V} levanta a cabeça, com ${O} em cima...`,
      ],
      attempt: [
        `💥 ${O} CHEGA FORTE em ${V}! O jogador cai e fica no chão, sentindo...`,
        `💥 Entrada dura de ${O}! ${V} cai e leva a mão ao pé! Os médicos já estão sendo chamados...`,
        `💥 ${O} entra com tudo e ${V} não se levanta! O jogo é parado...`,
      ],
    };
    case 'contact/stamp': return {
      buildUp: [
        `🎯 ${V} e ${O} vão juntos na bola no meio-campo...`,
        `⚡ ${V} domina e ${O} chega para a dividida...`,
        `🏃 ${V} sai jogando com a bola, e ${O} fecha por dentro...`,
      ],
      attempt: [
        `💥 ${O} PISA NO PÉ de ${V} na dividida! O jogador cai com as mãos no tornozelo...`,
        `💥 Dividida feia: a chuteira de ${O} desce no pé de ${V}! O jogo para...`,
        `💥 ${V} cai em dor depois do pisão de ${O}! O juiz manda parar...`,
      ],
    };
    case 'contact/shoulder': return {
      buildUp: [
        `🏃 ${V} acelera com a bola, e ${O} corre ao lado, ombro a ombro...`,
        `⚡ ${V} protege a bola e ${O} chega em velocidade...`,
        `💨 Disputa lateral entre ${V} e ${O}, os dois em ritmo forte...`,
      ],
      attempt: [
        `💥 ${O} DÁ O TRANCO em ${V}, que cai mal e fica caído! O jogo é parado...`,
        `💥 Trombada forte de ${O}! ${V} é jogado longe e não se levanta...`,
        `💥 ${V} leva um choque violento de ${O} e fica no chão com dores!`,
      ],
    };
    case 'aerial/heads': return {
      buildUp: [
        `☁️ Bola longa para o meio-campo! ${V} e ${O} sobem juntos...`,
        `☁️ Lançamento alto: ${V} e ${O} vão disputar pelo alto...`,
        `🎯 A bola vem lá de trás e os dois saltam ao mesmo tempo...`,
      ],
      attempt: [
        `💫 ${V} e ${O} SE CHOCAM no ar! Os dois caem, e ${V} fica atordoado no gramado...`,
        `💫 Choque de cabeças entre ${V} e ${O}! ${V} não se levanta, e o árbitro para o jogo!`,
        `💫 Pancada feia no alto! ${V} cai e leva as mãos à cabeça, e os médicos são chamados...`,
      ],
    };
    case 'aerial/landing': return {
      buildUp: [
        `☁️ Bola alta na intermediária! ${V} sobe para ganhar a disputa, com ${O} junto...`,
        `☁️ ${V} e ${O} saltam pela bola no meio-campo...`,
        `🎯 Lançamento longo: ${V} vai ao alto, com ${O} na marcação...`,
      ],
      attempt: [
        `🦵 ${V} GANHA A DISPUTA, mas cai mal e sente o joelho! O jogo é parado...`,
        `🦵 ${V} desce errado depois do salto e cai segurando a perna! O árbitro apita...`,
        `🦵 Queda feia de ${V}! Ele fica no chão, sem conseguir apoiar a perna...`,
      ],
    };
    case 'muscle/sprint': return {
      buildUp: [
        `⚡ ${V} arranca em velocidade com a bola, deixando ${O} para trás...`,
        `🚀 ${V} dispara pelo campo, em um pique forte...`,
        `💨 Contra-ataque de ${T}! ${V} puxa a corrida, em velocidade máxima...`,
      ],
      attempt: [
        `🩹 ${V} PARA DE REPENTE e leva a mão à parte de trás da coxa! Ele cai no gramado...`,
        `🩹 ${V} sente na corrida e desacelera, segurando a coxa! O jogo é parado...`,
        `🩹 Ninguém tocou nele: ${V} sente a musculatura e vai ao chão! Os médicos entram...`,
      ],
    };
    case 'muscle/stretch': return {
      buildUp: [
        `🎯 Lançamento para ${V}, que parte para alcançar a bola...`,
        `⚡ Bola longa na direção de ${V}, com ${O} no encalço...`,
        `🏃 ${V} corre para a bola na frente, de braços abertos...`,
      ],
      attempt: [
        `🩹 ${V} ESTICA A PERNA para alcançar a bola e sente atrás da coxa! Ele cai...`,
        `🩹 ${V} se estica todo na bola e fica no chão, com a mão na perna!`,
        `🩹 Estiramento! ${V} vai ao chão depois de alcançar a bola, e o jogo é parado...`,
      ],
    };
    case 'muscle/twist': return {
      buildUp: [
        `🏃 ${V} conduz a bola e faz o giro para fugir de ${O}...`,
        `⚡ ${V} muda de direção rápido, com ${O} marcando de perto...`,
        `🎯 ${V} gira com a bola sob pressão...`,
      ],
      attempt: [
        `🩹 ${V} PISA EM FALSO e cai sentindo o tornozelo! O jogo é parado...`,
        `🩹 O pé de ${V} fica preso no gramado, e ele cai com a mão no tornozelo!`,
        `🩹 ${V} torce o pé no giro e vai ao chão! Os médicos são chamados...`,
      ],
    };
    default: return linesFor('muscle', 'sprint', n);
  }
}

/** The keeper's own: a back-pass to his feet, and the leg gives way. */
function keeperLines({ V, T }: Names): Lines {
  return {
    buildUp: [
      `🧤 Recuo de bola para ${V}, que se prepara para o chute...`,
      `🧤 ${T} recua a bola para o goleiro, e ${V} se ajeita para bater...`,
      `🧤 Bola atrasada para ${V}, que vai à frente para devolvê-la...`,
    ],
    attempt: [
      `🩹 ${V} PLANTA O PÉ para chutar e a perna cede! Ele cai no gramado...`,
      `🩹 ${V} vai bater na bola e sente a coxa! O goleiro cai, e o jogo é parado...`,
      `🩹 Susto para ${T}: ${V} sente a perna no chute e vai ao chão!`,
    ],
  };
}

/** A line the match has not read lately (any, when all have been). */
function pickFresh(list: readonly string[], recent: readonly string[], rng: () => number): string {
  const fresh = list.filter(line => !recent.includes(line));
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(rng() * pool.length)];
}

export function injurySeed(event: MatchEvent, eventIndex: number): number {
  return seedFromString(`${eventIndex}|${event.minute}|injury|${event.teamId}|${event.playerId ?? ''}`);
}

export function narrateInjury(args: {
  event: MatchEvent;
  eventIndex: number;
  homeTeam: Team;
  awayTeam: Team;
  /** The rival the engine's foul says went in on him. */
  opponentId?: string;
  /** Lines this match has read lately, so they vary. */
  recent?: readonly string[];
  force?: { kind?: InjuryKind; variant?: InjuryVariant };
}): InjuryNarration {
  const { event, eventIndex, homeTeam, awayTeam, recent = [] } = args;
  const rng = seededRandom(injurySeed(event, eventIndex));
  const hurtTeam = event.teamId === homeTeam.id ? homeTeam : awayTeam;
  const hurt = hurtTeam.players.find(p => p.id === event.playerId);
  // A keeper is only ever hurt on his own (the pitch plays it so), and the play is his own.
  const keeper = hurt?.position === 'GK';
  const kind = keeper ? 'muscle' : args.force?.kind ?? injuryKindOf(event);
  const variantDraw = rng();
  const recorded = isInjuryVariantOf(kind, event.injuryVariant) ? event.injuryVariant : undefined;
  const variant: InjuryVariant = keeper ? 'twist' : isInjuryVariantOf(kind, args.force?.variant) ? args.force!.variant! : recorded ?? injuryVariantFor(kind, variantDraw);

  const otherTeam = hurtTeam.id === homeTeam.id ? awayTeam : homeTeam;
  const rival = otherTeam.players.find(p => p.id === args.opponentId);
  const names: Names = {
    V: hurt?.shortName ?? 'o jogador',
    O: rival?.shortName ?? 'o marcador',
    T: hurtTeam.name,
    U: otherTeam.name,
  };
  const lines = keeper ? keeperLines(names) : linesFor(kind, variant, names);
  return {
    kind, variant, injuredId: event.playerId, opponentId: args.opponentId, injuredTeamId: hurtTeam.id,
    buildUp: pickFresh(lines.buildUp, recent, rng),
    attempt: pickFresh(lines.attempt, recent, rng),
    reveal: event.description,
  };
}
