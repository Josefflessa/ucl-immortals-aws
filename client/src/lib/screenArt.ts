/**
 * The art of the screens a player can open from the home (Guia, news, achievements, season pass, profile),
 * as plain lists of public paths. appPrefetch and the opening loader warm them, so the screens show
 * everything at once instead of the pictures arriving piece by piece. Kept free of imports so a test can
 * check these lists against the folders in client/public: a new file there that is not listed fails it.
 */

const webp = (folder: string, names: readonly string[]) => names.map(name => `/${folder}/${name}.webp`);

/** Objects that are not in UI_OBJECTS (the tab bar and shortcuts) but are drawn by the news, the guide and the pass. */
export const EXTRA_OBJECT_ART = webp('objects', ['comojogar', 'medalha', 'novidades', 'pacote', 'passe', 'telao-gol', 'urna-sorteio', 'pc', 'paleta', 'favoritar-trancar', 'apito', 'prancheta', 'clube', 'bots', 'leilao', 'album', 'carteira', 'preset-classico', 'preset-copa', 'preset-relampago', 'preset-hardcore', 'preset-so-lendas', 'preset-pais-sorteado', 'preset-clube-sorteado', 'preset-penaltis', 'preset-orcamento', 'preset-azarao', 'preset-maratona', 'preset-caos', 'preset-do-zero', 'preset-sorte-grande', 'opt-livre', 'opt-craques', 'opt-azarao', 'opt-pais', 'opt-draft', 'opt-hibrido', 'opt-sorteado', 'opt-sem-oferta', 'opt-rodada', 'opt-fase', 'opt-ambos', 'opt-catalogo']);

/** Open to guests too: the Guia (Consulta do jogo) and the club project cards. */
export const GUIDE_ART = [
  ...webp('projects', ['analysis', 'betting', 'medical', 'missions', 'recruitment', 'stadium', 'supporters', 'training']),
  // Consulta do jogo (no Guia): emblemas das filosofias e ícones das seções.
  ...webp('consulta', ['caracteristica', 'filosofia']),
  ...webp('consulta/escolas', ['cholismo', 'dinastia', 'ferrolho', 'formacao', 'futebol_arte', 'galactica', 'gestao', 'posse', 'pressao', 'verticalidade']),
];

/** The achievement medals (levels 1 to 5), also drawn in the rankings and on the profile. */
export const ACHIEVEMENT_ART = webp('achievements', ['medal-bronze', 'medal-silver', 'medal-gold', 'medal-legendary', 'medal-immortal']);

/** Season and event cosmetics: name styles, profile backgrounds and match reactions. */
export const COSMETIC_ART = [
  ...webp('name-styles', ['valhalla-bronze', 'valhalla-gelo', 'valhalla-imortal', 'valhalla-ouro', 'valhalla-prata', 'valhalla-runa', 'olimpo-raio', 'olimpo-ambrosia', 'olimpo-marmore', 'olimpo-panteao']),
  ...webp('profile-backgrounds', ['jardim-de-jade', 'noites-de-neon', 'prisma-fraturado', 'reliquia-do-deserto', 'coracao-olimpo-bronze', 'coracao-olimpo-prata', 'coracao-olimpo-ouro', 'coracao-olimpo-imortais', 'coracao-olimpo-doze', 'coracao-olimpo-divino', 'valhalla-corvos', 'valhalla-dourada', 'valhalla-escudos', 'valhalla-yggdrasil', 'valhalla']),
  ...webp('reactions', ['assustado', 'bravo', 'chorando', 'comemorando', 'corvo', 'gg', 'hermes', 'icaro', 'medusa', 'minotauro', 'palmas', 'provocando', 'rindo', 'skal']),
];

/** Current amulets plus retired icons kept for clients on the previous bundle. */
export const AMULET_ART = webp('amuletos', ['cofre', 'recompensa', 'gols', 'vitorias', 'competicao', 'progresso', 'titularidade', 'faro']);

/** The light rays behind a revealed card (one image per rarity, plus the second colour of the top two). */
export const RAYS_ART = webp('gacha', ['rays-gold', 'rays-legendary', 'rays-immortal', 'rays-immortal-accent', 'rays-unique', 'rays-unique-accent']);

/** Folders in client/public whose every top-level webp must be listed above (checked by screenArt.test.ts). */
export const SCREEN_ART_FOLDERS: Readonly<Record<string, readonly string[]>> = {
  achievements: ACHIEVEMENT_ART,
  projects: GUIDE_ART,
  consulta: GUIDE_ART,
  'consulta/escolas': GUIDE_ART,
  'name-styles': COSMETIC_ART,
  'profile-backgrounds': COSMETIC_ART,
  reactions: COSMETIC_ART,
  gacha: RAYS_ART,
  amuletos: AMULET_ART,
};
