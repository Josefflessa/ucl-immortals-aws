// UCL Immortals — itens resgatáveis nas Novidades (docs/design/features/patch-notes.md).
// Um item de `shared/patchNotes.ts` com `resgate` entrega itens ao Inventário uma única vez por conta. A lista
// de itens vem sempre do catálogo do servidor, nunca do cliente, e a concessão única é a do ledger `inventory_grants`.
import { PATCH_NOTES } from '../shared/patchNotes.js';
import { grantItemsOnceStatements } from './inventory.js';

const PREFIX = 'patchnote:';

export const patchClaimRef = (versionId: string, itemId: string): string => `${PREFIX}${versionId}:${itemId}`;

/** `<versionId>:<itemId>` of every Novidades reward the account already claimed. One read, a few rows, by key prefix. */
export async function loadPatchClaims(db: D1Database, userId: string): Promise<string[]> {
  // `;` is the character after `:`, so this range is every ref starting with "patchnote:" and uses the primary key.
  const rows = await db.prepare('SELECT ref FROM inventory_grants WHERE user_id = ? AND ref >= ? AND ref < ?')
    .bind(userId, PREFIX, 'patchnote;').all<{ ref: string }>();
  return rows.results.map(row => row.ref.slice(PREFIX.length));
}

/**
 * Claims one Novidades reward. `claimed` is false when the account had already claimed it.
 * Costs one ledger write plus one write per item, once in the account's life.
 */
export async function claimPatchNote(db: D1Database, userId: string, versionId: string, itemId: string, now = Date.now()): Promise<{ claimed: boolean } | { error: 'not_found' }> {
  const item = PATCH_NOTES.find(version => version.id === versionId)?.itens.find(candidate => candidate.id === itemId);
  if (!item?.resgate || item.resgate.length === 0) return { error: 'not_found' };
  const statements = grantItemsOnceStatements(db, userId, patchClaimRef(versionId, itemId), item.resgate, now);
  if (statements.length === 0) return { error: 'not_found' };
  const results = await db.batch(statements);
  return { claimed: (results[0]?.meta?.changes ?? 0) === 1 };
}
