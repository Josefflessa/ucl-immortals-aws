import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import type { DatabaseSync as SqliteDatabase } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { chooseEventOption, loadOwnedClashSkins, loadOwnedUniqueCards, syncEventRewards } from './events';
import { UNIQUE_CARDS } from '../shared/game/gameData';
import { GAME_EVENT_BY_ID } from '../shared/game/events';

// ── A minimal D1 over node:sqlite (as in album.test.ts) ──
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
type DatabaseSync = SqliteDatabase;
type Param = string | number | null;
const toParam = (value: unknown): Param => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number' || typeof value === 'string') return value;
  return String(value);
};
class FakeStatement {
  constructor(private readonly db: DatabaseSync, readonly sql: string, readonly params: Param[] = []) {}
  bind(...params: unknown[]) { return new FakeStatement(this.db, this.sql, params.map(toParam)); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.params) as T[] }; }
  async run() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
  runSync() { const result = this.db.prepare(this.sql).run(...this.params); return { meta: { changes: Number(result.changes) } }; }
}
class FakeD1 {
  constructor(readonly db: DatabaseSync) {}
  prepare(sql: string) { return new FakeStatement(this.db, sql); }
  async batch(statements: FakeStatement[]) {
    this.db.exec('BEGIN');
    try {
      const results = statements.map(statement => statement.runSync());
      this.db.exec('COMMIT');
      return results;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}
const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');
function database() {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS_DIR).filter(name => name.endsWith('.sql')).sort()) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  db.exec(`INSERT INTO users (id, email, created_at, updated_at, last_seen_at) VALUES ('u1', 'u1@x', 0, 0, 0)`);
  return db;
}

describe('evento Halloween no servidor', () => {
  const halloween = GAME_EVENT_BY_ID.get('gramado-halloween-2026')!;
  let seq = 0;
  /** A Lendário competition with `winsBy5` routs, completed at `at`. */
  const addCompetition = (db: DatabaseSync, winsBy5: number, at: number) => db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
    VALUES (?, 'u1', 'online', 'legendary', 'league_knockout', 'T', 0, ?, ?)`)
    .run(`c${++seq}`, JSON.stringify({ career: { version: 1, winsBy5 } }), at);
  const ownedPitches = (db: DatabaseSync) => db.prepare(`SELECT pitch_key, event_id FROM user_pitches WHERE user_id = 'u1'`).all();

  it('concede o gramado uma única vez quando as goleadas na janela somam 20', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    const now = halloween.startsAt + 60_000;
    addCompetition(db, 6, now);
    addCompetition(db, 9, halloween.startsAt - 1); // antes do evento: não conta

    const partial = await syncEventRewards(d1, 'u1', now);
    expect(partial.states.find(state => state.id === halloween.id)).toMatchObject({ status: 'active', completed: false, pitchUnlocked: false });
    expect(partial.pitchesUnlocked).toEqual([]);

    addCompetition(db, 14, now);
    const done = await syncEventRewards(d1, 'u1', now);
    expect(done.pitchesUnlocked.filter(p => p.eventId === halloween.id)).toEqual([{ pitchKey: 'halloween', eventId: halloween.id }]);
    expect(done.states.find(state => state.id === halloween.id)).toMatchObject({ completed: true, pitchUnlocked: true });

    const again = await syncEventRewards(d1, 'u1', now);
    expect(again.pitchesUnlocked).toEqual([]);
    expect(ownedPitches(db).filter(row => row.event_id === halloween.id)).toEqual([{ pitch_key: 'halloween', event_id: halloween.id }]);
  });

  it('depois de 5/11 encerra e não conta competições novas', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    addCompetition(db, 20, halloween.endsAt);
    const result = await syncEventRewards(d1, 'u1', halloween.endsAt + 60_000);
    expect(result.states.find(state => state.id === halloween.id)).toMatchObject({ status: 'ended', completed: false });
    expect(ownedPitches(db)).not.toContainEqual(expect.objectContaining({ pitch_key: 'halloween' }));
  });
});

describe('Únicas da conta', () => {
  it('só conta as Únicas do álbum e as de evento que a conta tem', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    expect(await loadOwnedUniqueCards(d1, 'u1')).toEqual([]);
    const [first, second] = UNIQUE_CARDS;
    db.prepare(`INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES ('u1', ?, 1, 0, 0, 0)`).run(first.id);
    // A regular album card is not an Única.
    db.prepare(`INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES ('u1', 'not_a_unique_card', 1, 0, 0, 0)`).run();
    expect(await loadOwnedUniqueCards(d1, 'u1')).toEqual([first.id]);
    expect(await loadOwnedUniqueCards(d1, 'u1')).not.toContain(second.id);
  });
});

describe('evento Noites de Neon no servidor', () => {
  const vice = GAME_EVENT_BY_ID.get('noites-de-neon-2026')!;
  let seq = 0;
  const addCompetition = (db: DatabaseSync, wins: number, at: number, champion = true) => db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
    VALUES (?, 'u1', 'online', 'immortal', 'league_knockout', 'T', ?, ?, ?)`)
    .run(`v${++seq}`, champion ? 1 : 0, JSON.stringify({ wins }), at);
  const rows = (db: DatabaseSync, sql: string) => db.prepare(sql).all();

  it('entrega o conjunto ao vencer 20 competições no Imortal, sem contar jogos ou campanhas incompletas', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    const now = vice.startsAt + 60_000;
    for (let i = 0; i < 19; i += 1) addCompetition(db, 30, now + i);
    addCompetition(db, 30, now + 20, false);
    const partial = await syncEventRewards(d1, 'u1', now);
    expect(partial.states.find(state => state.id === vice.id)).toMatchObject({
      completed: false, nameStyleUnlocked: false, frameUnlocked: false, objectives: [{ progress: 19, target: 20 }],
    });
    expect(rows(db, `SELECT style_key FROM user_name_styles WHERE user_id = 'u1'`)).toEqual([]);

    addCompetition(db, 0, now + 21);
    const done = await syncEventRewards(d1, 'u1', now + 21);
    expect(done.states.find(state => state.id === vice.id)).toMatchObject({
      completed: true, frameUnlocked: true, coverUnlocked: true, cardUnlocked: true, nameStyleUnlocked: true,
    });
    await syncEventRewards(d1, 'u1', now);
    expect(rows(db, `SELECT style_key, event_id FROM user_name_styles WHERE user_id = 'u1'`)).toEqual([{ style_key: 'noites-de-neon', event_id: vice.id }]);
    expect(rows(db, `SELECT frame_key FROM user_frames WHERE user_id = 'u1' AND event_id = '${vice.id}'`)).toEqual([{ frame_key: 'noites-de-neon' }]);
    expect(rows(db, `SELECT card_id FROM user_event_cards WHERE user_id = 'u1' AND event_id = '${vice.id}'`)).toEqual([{ card_id: 'messi_miami_unico' }]);
  });

  it('retira o conjunto concedido pela regra antiga se a conta não venceu 20 competições', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    const now = vice.startsAt + 60_000;
    addCompetition(db, 14, now);
    addCompetition(db, 15, now + 1);
    db.prepare(`INSERT INTO profiles (user_id, username, display_name, avatar_key, cover_key, visibility, created_at, updated_at)
      VALUES ('u1', 'u1', 'User', 'mark-evans', 'cover-noites-de-neon', 'public', 0, 1)`).run();
    db.prepare(`UPDATE profiles SET avatar_frame_key = 'noites-de-neon', name_style_key = 'noites-de-neon' WHERE user_id = 'u1'`).run();
    db.prepare(`INSERT INTO user_frames (user_id, frame_key, event_id, unlocked_at) VALUES ('u1', 'noites-de-neon', ?, ?)`)
      .run(vice.id, now);
    db.prepare(`INSERT INTO user_covers (user_id, cover_key, source, unlocked_at) VALUES ('u1', 'cover-noites-de-neon', 'event', ?)`).run(now);
    db.prepare(`INSERT INTO user_event_cards (user_id, card_id, event_id, unlocked_at) VALUES ('u1', 'messi_miami_unico', ?, ?)`)
      .run(vice.id, now);
    db.prepare(`INSERT INTO user_name_styles (user_id, style_key, event_id, unlocked_at) VALUES ('u1', 'noites-de-neon', ?, ?)`)
      .run(vice.id, now);
    db.prepare(`INSERT INTO user_stickers (user_id, card_id, copies, spare, first_at, updated_at) VALUES ('u1', 'messi_miami_unico', 1, 0, ?, ?)`)
      .run(now, now);

    const result = await syncEventRewards(d1, 'u1', now + 2);
    expect(result.states.find(state => state.id === vice.id)).toMatchObject({
      completed: false, frameUnlocked: false, coverUnlocked: false, cardUnlocked: false, nameStyleUnlocked: false,
      objectives: [{ progress: 2, target: 20 }],
    });
    expect(rows(db, `SELECT frame_key FROM user_frames WHERE user_id = 'u1' AND event_id = '${vice.id}'`)).toEqual([]);
    expect(rows(db, `SELECT cover_key FROM user_covers WHERE user_id = 'u1' AND cover_key = 'cover-noites-de-neon'`)).toEqual([]);
    expect(rows(db, `SELECT card_id FROM user_event_cards WHERE user_id = 'u1' AND event_id = '${vice.id}'`)).toEqual([]);
    expect(rows(db, `SELECT style_key FROM user_name_styles WHERE user_id = 'u1' AND event_id = '${vice.id}'`)).toEqual([]);
    expect(rows(db, `SELECT card_id FROM user_stickers WHERE user_id = 'u1' AND card_id = 'messi_miami_unico'`)).toEqual([]);
    expect(rows(db, `SELECT avatar_frame_key, name_style_key, cover_key FROM profiles WHERE user_id = 'u1'`)).toEqual([
      { avatar_frame_key: null, name_style_key: null, cover_key: 'cover-01' },
    ]);
  });
});

describe('série Confronto no servidor (skins da abertura da partida)', () => {
  const neon = GAME_EVENT_BY_ID.get('confronto-neon-2026')!;
  let seq = 0;
  /** Uma competição no Ouro com 8 vitórias, concluída em `at`. */
  const addCompetition = (db: DatabaseSync, at: number, difficulty = 'gold') => db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, report_json, completed_at)
    VALUES (?, 'u1', 'solo', ?, 'league_knockout', 'T', 0, ?, ?)`)
    .run(`n${++seq}`, difficulty, JSON.stringify({ wins: 8, draws: 0, losses: 0, games: 8, goals: 20, goalsAgainst: 4 }), at);
  const rows = (db: DatabaseSync) => db.prepare(`SELECT skin_key, event_id FROM user_clash_skins WHERE user_id = 'u1'`).all();

  it('libera a skin uma única vez ao concluir os desafios dentro da janela', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    const now = neon.startsAt + 3 * 24 * 60 * 60 * 1000;
    for (let i = 0; i < 7; i += 1) addCompetition(db, now);
    addCompetition(db, neon.startsAt - 1000); // antes do evento: não conta
    addCompetition(db, now, 'bronze'); // dificuldade abaixo do Ouro: não conta

    const partial = await syncEventRewards(d1, 'u1', now);
    expect(partial.states.find(state => state.id === neon.id)).toMatchObject({ status: 'active', completed: false, rewardClashSkinKey: 'neon', clashSkinUnlocked: false });
    expect(rows(db)).toEqual([]);

    addCompetition(db, now);
    const done = await syncEventRewards(d1, 'u1', now);
    expect(done.states.find(state => state.id === neon.id)).toMatchObject({ completed: true, clashSkinUnlocked: true });
    expect(rows(db)).toEqual([{ skin_key: 'neon', event_id: neon.id }]);
    expect(await loadOwnedClashSkins(d1, 'u1')).toEqual(['neon']);

    await syncEventRewards(d1, 'u1', now);
    expect(rows(db)).toEqual([{ skin_key: 'neon', event_id: neon.id }]);
  });

  it('o evento que ainda não começou não libera nada, e uma competição depois do fim não conta', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    for (let i = 0; i < 8; i += 1) addCompetition(db, neon.endsAt + 1000);
    await syncEventRewards(d1, 'u1', neon.endsAt + 2000);
    expect(rows(db)).toEqual([]);
    const coliseu = GAME_EVENT_BY_ID.get('confronto-coliseu-2026')!;
    const before = await syncEventRewards(d1, 'u1', coliseu.startsAt - 1000);
    // Aparece como "em breve" (a aba existe), sem concluir nem liberar nada.
    expect(before.states.find(state => state.id === coliseu.id)).toMatchObject({ status: 'upcoming', completed: false, clashSkinUnlocked: false });
    expect(rows(db)).toEqual([]);
  });
});

describe('mini-evento Gigantes da Bota no servidor', () => {
  const italy = GAME_EVENT_BY_ID.get('escolha-italiana-2026')!;
  let seq = 0;
  const addTitle = (db: DatabaseSync, at: number, crest: string, difficulty = 'legendary', champion = true) => db.prepare(`INSERT INTO competition_history
    (id, user_id, mode, difficulty_id, format_id, team_name, champion, finish_stage, crest_id, report_json, completed_at)
    VALUES (?, 'u1', 'solo', ?, 'league_knockout', 'T', ?, ?, ?, '{"wins":8,"draws":0,"losses":0,"games":8}', ?)`)
    .run(`it${++seq}`, difficulty, champion ? 1 : 0, champion ? 'champion' : 'group', crest, at);

  it('grants only the chosen club skin after ten valid titles and remains idempotent', async () => {
    const db = database();
    const d1 = new FakeD1(db) as unknown as D1Database;
    const now = italy.startsAt + 60_000;
    expect(await chooseEventOption(d1, 'u1', italy.id, 'juventus', now)).toEqual({ ok: true });
    expect(await chooseEventOption(d1, 'u1', italy.id, 'milan', now + 1)).toEqual({ error: 'already_chosen' });
    for (let i = 0; i < 9; i += 1) addTitle(db, now + i, 'juventus');
    addTitle(db, now + 10, 'juventus', 'gold');
    addTitle(db, now + 11, 'milan');

    const partial = await syncEventRewards(d1, 'u1', now + 11);
    expect(partial.states.find(state => state.id === italy.id)).toMatchObject({
      chosenKey: 'juventus', completed: false, clashSkinUnlocked: false,
      objectives: [{ progress: 9, target: 10, done: false }],
    });
    expect(partial.states.find(state => state.id === italy.id)?.choices).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'juventus', rewardClashSkinKey: 'juventus', clashSkinUnlocked: false }),
    ]));
    expect(await loadOwnedClashSkins(d1, 'u1')).toEqual([]);

    addTitle(db, now + 12, 'juventus');
    const done = await syncEventRewards(d1, 'u1', now + 12);
    expect(done.states.find(state => state.id === italy.id)).toMatchObject({ completed: true, clashSkinUnlocked: true });
    expect(await loadOwnedClashSkins(d1, 'u1')).toEqual(['juventus']);
    await syncEventRewards(d1, 'u1', now + 12);
    expect(db.prepare(`SELECT skin_key, event_id FROM user_clash_skins WHERE user_id = 'u1'`).all()).toEqual([
      { skin_key: 'juventus', event_id: italy.id },
    ]);
  });
});
