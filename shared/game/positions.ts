/**
 * Primary positions used by cards and legacy roles retained by formations.
 * Left/right midfielders are represented as wingers on cards, but still fit
 * their matching wide-midfield formation slot as a native position.
 */
const LEGACY_WIDE_MIDFIELD_POSITION: Record<string, string> = {
  LM: 'LW',
  RM: 'RW',
};
const LEGACY_WINGBACK_SLOT: Record<string, string> = {
  LWB: 'LB',
  RWB: 'RB',
};

export function canonicalPrimaryPosition(position: string): string {
  return LEGACY_WIDE_MIDFIELD_POSITION[position] ?? position;
}

export function samePrimaryPosition(a: string, b: string): boolean {
  return canonicalPrimaryPosition(a) === canonicalPrimaryPosition(b);
}

/**
 * Matches a listed secondary position to a formation slot. Legacy wingback
 * identifiers share the fullback slot shown in the UI, but remain secondary
 * so they keep the normal secondary-position penalty.
 */
export function samePositionForSlot(a: string, b: string): boolean {
  return samePrimaryPosition(a, b)
    || LEGACY_WINGBACK_SLOT[a] === b
    || LEGACY_WINGBACK_SLOT[b] === a;
}

export function secondaryPositionMatches(positions: readonly string[], role: string): boolean {
  return positions.some(position => samePositionForSlot(position, role));
}

type PlayerPositionShape = {
  id?: unknown;
  shortName?: unknown;
  fullName?: unknown;
  position: string;
  secondaryPositions?: string[];
};

/** Converts an old LM/RM player record while retaining its former wingback coverage. */
export function normalizeLegacyPlayerPosition<T extends PlayerPositionShape>(player: T): T {
  const position = canonicalPrimaryPosition(player.position);
  const isLegacyWideMidfielder = position !== player.position;
  const oldDefaultSecondaries = player.position === 'LM' ? ['LWB'] : ['RWB'];
  const sourceSecondaries = player.secondaryPositions
    ?? (isLegacyWideMidfielder ? oldDefaultSecondaries : undefined);
  const secondaryPositions = sourceSecondaries?.filter(secondary => !samePrimaryPosition(secondary, position));
  const secondaryPositionsChanged = secondaryPositions !== undefined
    && (player.secondaryPositions === undefined
      || secondaryPositions.length !== player.secondaryPositions.length);

  if (!isLegacyWideMidfielder && !secondaryPositionsChanged) return player;

  return {
    ...player,
    position,
    ...(secondaryPositions !== undefined ? { secondaryPositions } : {}),
  };
}

function isPlayerPositionShape(value: Record<string, unknown>): value is Record<string, unknown> & PlayerPositionShape {
  return typeof value.id === 'string'
    && typeof value.position === 'string'
    && (typeof value.shortName === 'string' || typeof value.fullName === 'string')
    && (value.secondaryPositions == null
      || (Array.isArray(value.secondaryPositions)
        && value.secondaryPositions.every(position => typeof position === 'string')));
}

/**
 * Migrates old player snapshots in saved solo campaigns and online room frames.
 * The input is JSON-shaped game state; unchanged branches keep their references.
 */
export function normalizeLegacyPlayerPositionsDeep<T>(value: T, cache?: WeakMap<object, unknown>): T {
  if (Array.isArray(value)) {
    if (cache?.has(value)) return cache.get(value) as T;
    let normalized: unknown[] | null = null;
    for (let index = 0; index < value.length; index++) {
      const item = normalizeLegacyPlayerPositionsDeep(value[index], cache);
      if (item !== value[index]) {
        normalized ??= value.slice();
        normalized[index] = item;
      }
    }
    const result = (normalized ?? value) as T;
    cache?.set(value, result);
    return result;
  }

  if (!value || typeof value !== 'object') return value;

  const original = value as Record<string, unknown>;
  if (cache?.has(original)) return cache.get(original) as T;
  let normalized: Record<string, unknown> = isPlayerPositionShape(original)
    ? normalizeLegacyPlayerPosition(original)
    : original;

  for (const [key, child] of Object.entries(normalized)) {
    const nextChild = normalizeLegacyPlayerPositionsDeep(child, cache);
    if (nextChild !== child) {
      if (normalized === original) normalized = { ...original };
      normalized[key] = nextChild;
    }
  }

  cache?.set(original, normalized);
  return normalized as T;
}
