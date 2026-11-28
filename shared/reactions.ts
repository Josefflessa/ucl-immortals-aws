/** Reações da partida online: personagens reagindo. Só os ids viajam pela rede, a arte é do cliente. As 8 primeiras são de todas as contas, `skal` e `corvo` são prêmios do passe da Temporada 1, `minotauro` e `medusa` do Panteão do Olimpo (selos). */
export const REACTIONS = [
  { id: 'rindo', label: 'Rindo' },
  { id: 'comemorando', label: 'Comemorar' },
  { id: 'chorando', label: 'Chorando' },
  { id: 'provocando', label: 'Não ouvi' },
  { id: 'assustado', label: 'Assustado' },
  { id: 'bravo', label: 'Bravo' },
  { id: 'palmas', label: 'Palmas' },
  { id: 'gg', label: 'Bom jogo' },
  { id: 'skal', label: 'Skål' },
  { id: 'corvo', label: 'Mau agouro' },
  { id: 'minotauro', label: 'Marombado' },
  { id: 'medusa', label: 'Olhar de pedra' },
  { id: 'hermes', label: 'Tá lento' },
  { id: 'icaro', label: 'Derreti' },
] as const;

export type ReactionId = typeof REACTIONS[number]['id'];

const REACTION_IDS = new Set<string>(REACTIONS.map(reaction => reaction.id));

export function isReactionId(value: unknown): value is ReactionId {
  return typeof value === 'string' && REACTION_IDS.has(value);
}

export function reactionLabel(id: ReactionId): string {
  return REACTIONS.find(reaction => reaction.id === id)!.label;
}

/** Balde de fichas: rajada de 3 e reposição de 1 a cada 2 s. */
export const REACTION_BURST = 3;
export const REACTION_REFILL_MS = 2000;
/** Tempo que a reação recebida fica na tela. */
export const REACTION_SHOW_MS = 2500;

export interface ReactionBucket { tokens: number; at: number }

/** Consome uma ficha. Devolve false (e não altera o balde) quando o limite foi atingido. */
export function takeReactionToken(bucket: ReactionBucket, now: number): boolean {
  bucket.tokens = Math.min(REACTION_BURST, bucket.tokens + Math.max(0, now - bucket.at) / REACTION_REFILL_MS);
  bucket.at = now;
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

/** As reações que a conta leva para a partida: sempre 8 vagas, sem repetir, na ordem da bandeja. */
export const REACTION_SLOTS = 8;
/** Reações ganhas (passe, eventos): só a conta que as ganhou as tem. */
const EARNED_REACTION_IDS: ReadonlySet<string> = new Set(['skal', 'corvo', 'minotauro', 'medusa', 'hermes', 'icaro']);
export const DEFAULT_REACTION_SET: readonly ReactionId[] = REACTIONS.filter(reaction => !EARNED_REACTION_IDS.has(reaction.id)).map(reaction => reaction.id);

export function isEarnedReactionId(value: unknown): value is ReactionId {
  return typeof value === 'string' && EARNED_REACTION_IDS.has(value);
}

/** Aceita a lista salva (ou lixo) e devolve sempre um conjunto válido: ids válidos e únicos, vagas faltantes completadas pelas padrão. */
export function normalizeReactionSet(value: unknown, owned: readonly ReactionId[] = DEFAULT_REACTION_SET): ReactionId[] {
  const picked: ReactionId[] = [];
  if (Array.isArray(value)) for (const id of value) if (isReactionId(id) && owned.includes(id) && !picked.includes(id) && picked.length < REACTION_SLOTS) picked.push(id);
  for (const id of DEFAULT_REACTION_SET) if (picked.length < REACTION_SLOTS && !picked.includes(id)) picked.push(id);
  return picked;
}

/** Conjunto enviado pelo cliente: exatamente 8 ids válidos e distintos (senão a gravação é recusada). */
export function isReactionSet(value: unknown, owned: readonly ReactionId[] = DEFAULT_REACTION_SET): value is ReactionId[] {
  return Array.isArray(value) && value.length === REACTION_SLOTS && value.every(id => isReactionId(id) && owned.includes(id)) && new Set(value).size === REACTION_SLOTS;
}

/** As reações que a conta tem: as 8 iniciais e as ganhas (`earned` são os ids ganhos que a conta guarda). */
export function ownedReactionIds(earned?: readonly string[] | null): readonly ReactionId[] {
  const extra = (earned ?? []).filter(isEarnedReactionId);
  return [...DEFAULT_REACTION_SET, ...REACTIONS.map(reaction => reaction.id).filter(id => extra.includes(id))];
}
