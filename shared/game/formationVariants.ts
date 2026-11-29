// Formação ajustada (Prancheta): cada jogador de linha pode ser arrastado, em qualquer ponto, dentro da área de
// movimento da posição dele. A função vem da zona do campo onde ele fica (`roleAt`), então soltar mais à frente
// ou mais aberto muda a função de verdade. Dois jogadores não se sobrepõem e o time mantém defesa e ataque mínimos.
//
// O ajuste vive no próprio id, `4-3-3~8:1236,9:5020` (vaga 1..10 e `xxyy`, dois dígitos cada), então nada novo é
// salvo: time, sala online e replay já guardam o `formationId`. Toda leitura de formação passa por
// `getFormation`, e o pedra-papel-tesoura continua lendo a formação base (`baseFormationId`).
import { FORMATIONS, type Formation, type FormationPosition } from './gameData';

const SEPARATOR = '~';

/** Limites do campo para um jogador de linha (0 a 100, ataque em cima). Dois dígitos no id. */
export const PITCH_BOUNDS = { xMin: 10, xMax: 90, yMin: 10, yMax: 86 } as const;
/** Área de movimento: elipse ao redor da posição original, em unidades do campo. */
export const REACH = { rx: 24, ry: 17 } as const;
/**
 * Espaço mínimo entre dois jogadores, em unidades do campo. A carta no campo da escalação ocupa cerca de 19 por 18, então
 * a 14 de lado e 13 de altura as cartas se encostam só um pouco na quina. Medido: 20 e 18 (carta inteira sem encostar)
 * deixava 23 de 60 posições com menos de 15% da área livre, e jogador preso não é usável; com 14 e 13 a média livre
 * é 56% e só 1 posição fica abaixo de 15%. Com o goleiro basta 12 de altura, como já é nas formações de 3 e 5 zagueiros.
 */
export const MIN_DX = 14;
export const MIN_DY = 13;
export const MIN_DY_KEEPER = 12;
/** Mínimos para o time continuar jogável: sem eles dá para montar um time sem defesa ou sem ataque. */
export const MIN_BACKLINE = 3;
export const MIN_FORWARDS = 1;

/** Zonas do campo: bordas das faixas (de cima para baixo: ataque, meia ofensivo, meio, volante, defesa) e das laterais. */
export const ZONE_EDGES = [29, 45, 57, 68] as const;
export const WIDE_LEFT = 20;
export const WIDE_RIGHT = 80;
export const ZONE_NAMES = ['Ataque', 'Armação', 'Meio', 'Vol.', 'Defesa'] as const;

/** Índice da faixa (0 ataque ... 4 defesa) de uma altura. */
export function zoneOf(y: number): number {
  const index = ZONE_EDGES.findIndex(edge => y < edge);
  return index < 0 ? ZONE_EDGES.length : index;
}

/** A função de quem joga neste ponto do campo. É a regra única: a tela e o servidor usam a mesma. */
export function roleAt(x: number, y: number): string {
  const zone = zoneOf(y);
  const side = x < WIDE_LEFT ? 'left' : x > WIDE_RIGHT ? 'right' : 'center';
  if (zone === 0) return side === 'left' ? 'LW' : side === 'right' ? 'RW' : 'ST';
  if (zone === 1) return side === 'left' ? 'LM' : side === 'right' ? 'RM' : 'CAM';
  if (zone === 2) return side === 'left' ? 'LM' : side === 'right' ? 'RM' : 'CM';
  if (zone === 3) return side === 'left' ? 'LM' : side === 'right' ? 'RM' : 'CDM';
  return side === 'left' ? 'LB' : side === 'right' ? 'RB' : 'CB';
}

const BACKLINE_ROLES = new Set(['CB', 'LB', 'RB', 'LWB', 'RWB']);
const FORWARD_ROLES = new Set(['ST', 'LW', 'RW']);

export interface FormationSpot { x: number; y: number }
export type MoveProblem = 'bounds' | 'area' | 'overlap' | 'backline' | 'forward';

/** Dentro da área de movimento da posição original? */
export function inReach(origin: FormationSpot, spot: FormationSpot): boolean {
  return ((spot.x - origin.x) / REACH.rx) ** 2 + ((spot.y - origin.y) / REACH.ry) ** 2 <= 1;
}

/** O ponto mais próximo de (x, y) que ainda está dentro do campo e da área de movimento do jogador (soltar longe demais encosta no limite). */
export function clampToReach(origin: FormationSpot, x: number, y: number): FormationSpot {
  let spot = { x: Math.min(PITCH_BOUNDS.xMax, Math.max(PITCH_BOUNDS.xMin, x)), y: Math.min(PITCH_BOUNDS.yMax, Math.max(PITCH_BOUNDS.yMin, y)) };
  for (let scale = 1; scale > 0; scale -= 0.02) {
    const candidate = { x: Math.round(origin.x + (spot.x - origin.x) * scale), y: Math.round(origin.y + (spot.y - origin.y) * scale) };
    if (inReach(origin, candidate)) return candidate;
  }
  return { x: origin.x, y: origin.y };
}

/** O campo da escalação desenha o goleiro em y 90 (a carta não passa da borda), não em 92. */
const KEEPER_DRAWN_Y = 90;

/** As cartas dos dois jogadores ficariam coladas demais? */
export const tooClose = (a: FormationSpot, b: FormationSpot, keeperInvolved = false): boolean => {
  const ay = keeperInvolved ? Math.min(a.y, KEEPER_DRAWN_Y) : a.y;
  const by = keeperInvolved ? Math.min(b.y, KEEPER_DRAWN_Y) : b.y;
  return Math.abs(a.x - b.x) < MIN_DX && Math.abs(ay - by) < (keeperInvolved ? MIN_DY_KEEPER : MIN_DY);
};

/**
 * Quanto encolher as cartas do campo da escalação (de 0,5 a 1) para o corpo de nenhuma ficar por cima de outro,
 * olhando só os pares com um jogador movido: as sobreposições leves que já existem nas formações base ficam como são.
 * `card` é o tamanho do corpo da carta em unidades do campo. A moldura de nível passa para fora do corpo e pode invadir
 * o espaço entre vizinhas, como no resto do jogo.
 */
export function cardFitScale(positions: readonly FormationSpot[], moved: readonly number[], card: { w: number; h: number }): number {
  const drawnY = (y: number) => Math.min(KEEPER_DRAWN_Y, Math.max(10, y));
  let scale = 1;
  for (const i of moved) for (let j = 0; j < positions.length; j++) {
    if (j === i || !positions[i] || !positions[j]) continue;
    scale = Math.min(scale, Math.max(Math.abs(positions[i].x - positions[j].x) / card.w, Math.abs(drawnY(positions[i].y) - drawnY(positions[j].y)) / card.h));
  }
  return Math.min(1, Math.max(0.5, scale));
}

/** O time tem defesa e ataque suficientes? */
export const lineupIsPlayable = (roles: readonly string[]): boolean =>
  roles.filter(r => BACKLINE_ROLES.has(r)).length >= MIN_BACKLINE && roles.filter(r => FORWARD_ROLES.has(r)).length >= MIN_FORWARDS;

/** Confere um conjunto de movimentos `{vaga: ponto}` sobre a formação base. Devolve as posições ou o motivo da recusa. */
function resolve(base: Formation, moves: Record<number, FormationSpot>): { positions: FormationPosition[] } | { problem: MoveProblem } {
  const positions: FormationPosition[] = base.positions.map(p => ({ ...p }));
  for (const [rawSlot, spot] of Object.entries(moves)) {
    const slot = Number(rawSlot);
    const origin = base.positions[slot];
    if (!origin || slot < 1) return { problem: 'bounds' };
    if (!Number.isInteger(spot.x) || !Number.isInteger(spot.y) || spot.x < PITCH_BOUNDS.xMin || spot.x > PITCH_BOUNDS.xMax || spot.y < PITCH_BOUNDS.yMin || spot.y > PITCH_BOUNDS.yMax) return { problem: 'bounds' };
    if (!inReach(origin, spot)) return { problem: 'area' };
    positions[slot] = { role: roleAt(spot.x, spot.y), x: spot.x, y: spot.y };
  }
  for (const slot of Object.keys(moves).map(Number)) {
    for (let other = 0; other < positions.length; other++) if (other !== slot && tooClose(positions[slot], positions[other], other === 0)) return { problem: 'overlap' };
  }
  const roles = positions.map(p => p.role);
  if (roles.filter(r => BACKLINE_ROLES.has(r)).length < MIN_BACKLINE) return { problem: 'backline' };
  if (roles.filter(r => FORWARD_ROLES.has(r)).length < MIN_FORWARDS) return { problem: 'forward' };
  return { positions };
}

const cache = new Map<string, Formation | null>();

export function baseFormationId(formationId: string): string {
  const cut = formationId.indexOf(SEPARATOR);
  return cut < 0 ? formationId : formationId.slice(0, cut);
}

/** Lê o id: os ajustes `{vaga: ponto}`, ou `null` se estiver mal formado. Sem ajuste devolve objeto vazio. */
function parseMoves(formationId: string): Record<number, FormationSpot> | null {
  const cut = formationId.indexOf(SEPARATOR);
  if (cut < 0) return {};
  const out: Record<number, FormationSpot> = {};
  let previous = 0;
  for (const part of formationId.slice(cut + 1).split(',')) {
    const match = /^(\d{1,2}):(\d{2})(\d{2})$/.exec(part);
    if (!match) return null;
    const slot = Number(match[1]);
    if (slot <= previous) return null; // ordem crescente e sem repetir: um só id por esquema
    previous = slot;
    out[slot] = { x: Number(match[2]), y: Number(match[3]) };
  }
  return out;
}

function build(formationId: string): Formation | null {
  const base = FORMATIONS.find(f => f.id === baseFormationId(formationId));
  const moves = parseMoves(formationId);
  if (!base || !moves) return null;
  if (Object.keys(moves).length === 0) return formationId === base.id ? base : null;
  // Um movimento para o mesmo ponto original não é ajuste: o id canônico dessa formação é o da base.
  if (Object.entries(moves).some(([slot, spot]) => base.positions[Number(slot)]?.x === spot.x && base.positions[Number(slot)]?.y === spot.y)) return null;
  const resolved = resolve(base, moves);
  return 'positions' in resolved ? { ...base, id: formationId, name: `${base.name} ajustada`, positions: resolved.positions } : null;
}

/** A formação do id (base ou ajustada), ou `undefined` se o id não existe ou o ajuste não é válido. */
export function getFormation(formationId: string | null | undefined): Formation | undefined {
  if (!formationId) return undefined;
  if (!cache.has(formationId)) cache.set(formationId, build(formationId));
  return cache.get(formationId) ?? undefined;
}

const two = (value: number) => String(Math.round(value)).padStart(2, '0');

/** Monta o id canônico a partir dos movimentos `{vaga: ponto}`. Pontos arredondados; quem voltou ao original sai do id. */
export function buildFormationId(baseId: string, moves: Record<number, FormationSpot>): string {
  const base = FORMATIONS.find(f => f.id === baseId);
  if (!base) return baseId;
  const parts = Object.entries(moves)
    .map(([slot, spot]) => [Number(slot), { x: Math.round(spot.x), y: Math.round(spot.y) }] as const)
    .filter(([slot, spot]) => base.positions[slot] && !(base.positions[slot].x === spot.x && base.positions[slot].y === spot.y))
    .sort((a, b) => a[0] - b[0])
    .map(([slot, spot]) => `${slot}:${two(spot.x)}${two(spot.y)}`);
  return parts.length === 0 ? baseId : `${baseId}${SEPARATOR}${parts.join(',')}`;
}

/** Os movimentos `{vaga: ponto}` do id, vazio para formação sem ajuste ou id inválido. */
export function formationMoves(formationId: string): Record<number, FormationSpot> {
  return getFormation(formationId) ? parseMoves(formationId) ?? {} : {};
}

export type TryMove = { ok: true; id: string; role: string } | { ok: false; problem: MoveProblem; role: string };

/** Vale levar a vaga `slot` para `(x, y)` a partir do esquema atual? Devolve o novo id ou o motivo, sempre com a função do ponto. */
export function tryMove(formationId: string, slot: number, x: number, y: number): TryMove {
  const baseId = baseFormationId(formationId);
  const base = FORMATIONS.find(f => f.id === baseId);
  const spot = { x: Math.round(x), y: Math.round(y) };
  const role = roleAt(spot.x, spot.y);
  if (!base) return { ok: false, problem: 'bounds', role };
  const moves = { ...formationMoves(formationId), [slot]: spot };
  const id = buildFormationId(baseId, moves);
  if (getFormation(id)) return { ok: true, id, role };
  // `resolve` diz o motivo; o ponto original (id igual ao da base) já foi aceito acima.
  const resolved = resolve(base, Object.fromEntries(Object.entries(moves).filter(([s, p]) => !(base.positions[Number(s)]?.x === p.x && base.positions[Number(s)]?.y === p.y))));
  return { ok: false, problem: 'problem' in resolved ? resolved.problem : 'bounds', role };
}
