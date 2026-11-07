// Checkpoints that let an idempotent reconciliation (event rewards, campaign packs,
// achievement packs) skip its full scan when nothing it depends on has changed.
// A checkpoint is only a cache of "this exact input was already reconciled":
// losing, corrupting or failing to write one just makes the next call do the full work.

export type CheckpointKind = 'events' | 'campaign_grants' | 'pack_rewards';

/** Stable short digest of a JSON value (functions count through their source). Not a security hash. */
export function signatureOf(value: unknown): string {
  const text = JSON.stringify(value, (_key, item) => (typeof item === 'function' ? item.toString() : item)) ?? '';
  // cyrb53: two 32-bit lanes, so an accidental collision is vanishingly unlikely for this use.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16)}${(h1 >>> 0).toString(16)}-${text.length}`;
}

export interface CheckpointState {
  /** Signature stored by the last successful reconciliation, if any. */
  signature: string | null;
  /** JSON stored with the signature (e.g. the evaluation it produced), if any. */
  payload: string | null;
  /**
   * `profile_stats.competitions_completed`, bumped in the same batch as every saved competition.
   * Null when the account has no stats row, in which case callers must not trust a checkpoint.
   */
  competitions: number | null;
}

/**
 * One-row read of the stored checkpoint plus the account's saved-competition counter. Never throws
 * (e.g. while the migration is not applied yet): an unknown state just means "do the full work".
 */
export async function loadCheckpoint(db: D1Database, userId: string, kind: CheckpointKind): Promise<CheckpointState> {
  try {
    const row = await db.prepare(`SELECT
        (SELECT signature FROM user_sync_checkpoints WHERE user_id = ? AND kind = ?) AS signature,
        (SELECT payload FROM user_sync_checkpoints WHERE user_id = ? AND kind = ?) AS payload,
        (SELECT competitions_completed FROM profile_stats WHERE user_id = ?) AS competitions`)
      .bind(userId, kind, userId, kind, userId).first<{ signature: string | null; payload: string | null; competitions: number | null }>();
    return {
      signature: row?.signature ?? null,
      payload: row?.payload ?? null,
      competitions: row?.competitions == null ? null : Number(row.competitions),
    };
  } catch (error) {
    console.error(`[sync-checkpoint] could not load ${kind}:`, error);
    return { signature: null, payload: null, competitions: null };
  }
}

/**
 * Records that `signature` was fully reconciled. Call it only after the reconciliation's own
 * writes succeeded, with a signature built from state read BEFORE the scan, so anything saved
 * meanwhile changes the next signature. Never throws: the checkpoint is only an optimization.
 */
export async function saveCheckpoint(db: D1Database, userId: string, kind: CheckpointKind, signature: string, now = Date.now(), payload: string | null = null): Promise<void> {
  try {
    await db.prepare(`INSERT INTO user_sync_checkpoints (user_id, kind, signature, payload, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, kind) DO UPDATE SET signature = excluded.signature, payload = excluded.payload, updated_at = excluded.updated_at
      WHERE user_sync_checkpoints.signature <> excluded.signature OR user_sync_checkpoints.payload IS NOT excluded.payload`)
      .bind(userId, kind, signature, payload, now).run();
  } catch (error) {
    console.error(`[sync-checkpoint] could not save ${kind}:`, error);
  }
}
