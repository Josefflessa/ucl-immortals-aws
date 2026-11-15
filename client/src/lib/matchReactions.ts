import type { ReactionId } from '../../../shared/reactions';

// Reações recebidas do adversário. O provider publica aqui e a tela da partida escuta: nada vai para o estado
// da sala, porque a reação não é gravada nem sincronizada.
export interface IncomingReaction { fromPlayerId: string; reactionId: ReactionId; seq: number }

const listeners = new Set<(reaction: IncomingReaction) => void>();
let seq = 0;

export function publishMatchReaction(fromPlayerId: string, reactionId: ReactionId): void {
  const reaction = { fromPlayerId, reactionId, seq: ++seq };
  listeners.forEach(listener => listener(reaction));
}

export function subscribeMatchReactions(listener: (reaction: IncomingReaction) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const MUTE_KEY = 'ucl-reactions-muted';

export function readReactionsMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export function writeReactionsMuted(muted: boolean): void {
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* sem armazenamento: vale só nesta sessão */ }
}
