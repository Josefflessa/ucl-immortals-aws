/** Only allow known filters and sort orders into SQL. All user values remain bound parameters. */
export function historyFilters(params?: URLSearchParams) {
  const mode = params?.get('mode');
  const outcome = params?.get('outcome');
  const sort = params?.get('sort');
  const clauses: string[] = [];
  const binds: (string | number)[] = [];
  if (mode === 'solo' || mode === 'online') { clauses.push('mode = ?'); binds.push(mode); }
  if (outcome === 'champion') clauses.push('champion = 1');
  if (outcome === 'favorite') clauses.push('favorite = 1');
  return { sql: clauses.length ? ` AND ${clauses.join(' AND ')}` : '', binds, order: sort === 'oldest' ? 'completed_at ASC, id ASC' : 'completed_at DESC, id DESC' };
}
