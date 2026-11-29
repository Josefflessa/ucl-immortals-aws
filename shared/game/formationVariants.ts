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
 * Espaço mínimo entre dois jogadores, em unidades do campo de cartas. O corpo da carta ocupa cerca de 17 por 16 no celular
 * e, com a moldura de nível, 19 por 19. A 16 de lado ou 15 de altura (o goleiro também a 15) as cartas encolhem no máximo
 * até cerca de 80% para não se cobrirem. Medido: 14 e 13 deixavam mais espaço (51% livre em média) mas encolhiam as cartas
 * até 64%, o que fica pequeno demais; 17 e 16 prendiam jogadores (5 posições com menos de 10% livre).
 */
export const MIN_DX = 16;
export const MIN_DY = 15;
export const MIN_DY_KEEPER = 15;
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

/**
 * Alturas com que o campo de cartas (`FormationField`: "Meu time" e o resultado) desenha cada formação base, por vaga.
 * O campo compacto da partida usa as coordenadas do jogo; as cartas, que são grandes, ganham estas alturas para cada
 * formação ler como um bloco compacto sem sobrepor as linhas. O goleiro fica fundo, em 90.
 */
export const CARD_FIELD_Y: Readonly<Record<string, readonly number[]>> = {
  '4-3-3': [90, 68, 70, 70, 68, 45, 49, 45, 25, 15, 25],
  '4-2-3-1': [90, 68, 70, 70, 68, 48, 48, 35, 32, 35, 15],
  '4-4-2': [90, 68, 70, 70, 68, 44, 46, 46, 44, 22, 22],
  '3-5-2': [90, 68, 70, 68, 45, 43, 47, 43, 45, 22, 22],
  '3-4-3': [90, 68, 70, 68, 44, 46, 46, 44, 20, 13, 20],
  '5-3-2': [90, 66, 68, 70, 68, 66, 44, 47, 44, 22, 22],
};

/** Onde a vaga é desenhada no campo de cartas. Formação ajustada: a altura da tabela da base mais o quanto o jogador foi movido. */
export function cardFieldY(baseId: string, slot: number, rawY: number): number {
  const tuned = CARD_FIELD_Y[baseId]?.[slot];
  const baseY = FORMATIONS.find(f => f.id === baseId)?.positions[slot]?.y;
  const y = tuned !== undefined && baseY !== undefined ? rawY + (tuned - baseY) : rawY;
  return Math.min(KEEPER_DRAWN_Y, Math.max(10, y));
}

/** As posições de todas as vagas como o campo de cartas as desenha. */
export const cardFieldSpots = (baseId: string, positions: readonly FormationSpot[]): FormationSpot[] =>
  positions.map((position, slot) => ({ x: position.x, y: cardFieldY(baseId, slot, position.y) }));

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
  // O espaço é medido onde as cartas são desenhadas (campo de cartas), não nas coordenadas cruas do jogo.
  const shown = cardFieldSpots(base.id, positions);
  for (const slot of Object.keys(moves).map(Number)) {
    for (let other = 0; other < positions.length; other++) if (other !== slot && tooClose(shown[slot], shown[other], other === 0)) return { problem: 'overlap' };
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

/** Deslocamentos inteiros ordenados do mais perto ao mais longe, para procurar o ponto permitido mais próximo. */
const SEARCH_OFFSETS: Array<[number, number]> = (() => {
  const out: Array<[number, number]> = [];
  for (let dx = -30; dx <= 30; dx++) for (let dy = -30; dy <= 30; dy++) if (dx * dx + dy * dy <= 900) out.push([dx, dy]);
  return out.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
})();

/**
 * O ponto permitido mais próximo de (x, y) para a vaga `slot`: dentro do campo e da área dele, longe o bastante dos outros
 * e sem quebrar o mínimo do time. Soltar num ponto proibido leva ao mais perto que vale, em vez de recusar. `null` só se não
 * houver nenhum perto (não acontece nas formações atuais).
 */
export function nearestValidSpot(formationId: string, slot: number, x: number, y: number): FormationSpot | null {
  const base = FORMATIONS.find(f => f.id === baseFormationId(formationId));
  const origin = base?.positions[slot];
  if (!base || !origin || slot < 1) return null;
  const moves = formationMoves(formationId);
  const target = clampToReach(origin, x, y);
  for (const [dx, dy] of SEARCH_OFFSETS) {
    const spot = { x: target.x + dx, y: target.y + dy };
    if (!('problem' in resolve(base, { ...moves, [slot]: spot }))) return spot;
  }
  return null;
}

/** A caixa (em coordenadas do jogo) onde a vaga `slot` não pode ficar por causa do jogador `other`: a que as cartas se tocariam no campo de cartas. */
export function forbiddenBox(formationId: string, slot: number, other: number): { x0: number; x1: number; y0: number; y1: number } | null {
  const baseId = baseFormationId(formationId);
  const base = FORMATIONS.find(f => f.id === baseId);
  const formation = getFormation(formationId);
  const mine = base?.positions[slot];
  if (!base || !formation || !mine || slot < 1 || !formation.positions[other]) return null;
  const shift = cardFieldY(baseId, slot, mine.y) - mine.y; // quanto o campo de cartas desloca esta vaga em relação ao jogo
  const shownOther = cardFieldY(baseId, other, formation.positions[other].y);
  const dy = other === 0 ? MIN_DY_KEEPER : MIN_DY;
  return { x0: formation.positions[other].x - MIN_DX, x1: formation.positions[other].x + MIN_DX, y0: shownOther - shift - dy, y1: shownOther - shift + dy };
}
