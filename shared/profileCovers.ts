import { ASCENSAO_GODS, ascensaoKey } from './game/ascensaoCatalog';

export interface ProfileCoverPreset {
  key: string;
  name: string;
  src: string;
  /** Absent for cover presets that remain free. */
  shopPrice?: number;
  /** Earned only as a reward (never free nor sold); the text says where it comes from. */
  rewardOnly?: string;
}

/** The original profile covers, with the account's starter options kept free. */
export const PROFILE_COVER_PRESETS: readonly ProfileCoverPreset[] = [
  { key: 'cover-01', name: 'Cidade futurista', src: '/profile-covers/city-lights.webp' },
  { key: 'cover-02', name: 'Bosque nevado', src: '/profile-covers/snow-grove.webp' },
  { key: 'cover-03', name: 'Observatório', src: '/profile-covers/stargazer-tower.webp' },
  { key: 'cover-04', name: 'Mercado nas nuvens', src: '/profile-covers/cloud-market.webp', shopPrice: 250 },
  { key: 'cover-05', name: 'Cachoeira lunar', src: '/profile-covers/moonfall.webp', shopPrice: 250 },
  { key: 'cover-06', name: 'Salão de inverno', src: '/profile-covers/frost-hall.webp', shopPrice: 250 },
  { key: 'cover-07', name: 'Tesouro do dragão', src: '/profile-covers/dragon-hoard.webp', shopPrice: 250 },
  { key: 'cover-08', name: 'Cemitério sob a lua', src: '/profile-covers/graveyard.webp' },
  { key: 'cover-09', name: 'Porto ao entardecer', src: '/profile-covers/sunset-harbor.webp' },
  { key: 'cover-10', name: 'Cripta antiga', src: '/profile-covers/crypt.webp', shopPrice: 250 },
  { key: 'cover-11', name: 'Cachoeira na floresta', src: '/profile-covers/jungle-falls.webp' },
  { key: 'cover-12', name: 'Árvore neon', src: '/profile-covers/neon-tree.webp', shopPrice: 250 },
  { key: 'cover-13', name: 'Baleia nas nuvens', src: '/profile-covers/sky-whale.webp', shopPrice: 250 },
  { key: 'cover-14', name: 'Vórtice de lava', src: '/profile-covers/lava-vortex.webp', shopPrice: 250 },
  { key: 'cover-15', name: 'Cúpula submersa', src: '/profile-covers/sunken-dome.webp' },
  { key: 'cover-16', name: 'Salão do trono', src: '/profile-covers/throne-hall.webp', shopPrice: 250 },
  { key: 'cover-17', name: 'Templo em ruínas', src: '/profile-covers/temple-ruins.webp', shopPrice: 250 },
  { key: 'cover-18', name: 'Grande biblioteca', src: '/profile-covers/grand-library.webp', shopPrice: 250 },
  { key: 'cover-19', name: 'Ponte do castelo', src: '/profile-covers/castle-bridge.webp' },
  { key: 'cover-20', name: 'Pé de feijão', src: '/profile-covers/beanstalk-sky.webp', shopPrice: 250 },
  { key: 'cover-21', name: 'Janela na chuva', src: '/profile-covers/rainy-window.webp', shopPrice: 250 },
  { key: 'cover-22', name: 'Pântano ao crepúsculo', src: '/profile-covers/twilight-swamp.webp', shopPrice: 250 },
  { key: 'cover-23', name: 'Janela da nave', src: '/profile-covers/starship-window.webp', shopPrice: 250 },
  { key: 'cover-24', name: 'Estaleiro espacial', src: '/profile-covers/space-shipyard.webp', shopPrice: 250 },
  { key: 'cover-arena-crepusculo', name: 'Arena ao crepúsculo', src: '/profile-covers/arena-crepusculo.webp', shopPrice: 250 },
  { key: 'cover-gruta-ametista-suave', name: 'Gruta de ametista', src: '/profile-covers/gruta-ametista-suave.webp', shopPrice: 250 },
  // Temporada 0: prêmio do Top 2 do ranking (shared/game/seasons.ts).
  { key: 'cover-season-0', name: 'Observatório estelar', src: '/profile-covers/genese-observatorio.webp', rewardOnly: 'Prêmio do Top 2 da Temporada 0' },
  // Temporada 1 (Valhalla): Top 2 do ranking e trilha Premium do passe.
  { key: 'cover-season-1', name: 'Portal de Valhalla', src: '/profile-covers/valhalla-portal.webp', rewardOnly: 'Prêmio do Top 2 da Temporada 1' },
  { key: 'valhalla-salao', name: 'Salão de Valhalla', src: '/profile-covers/valhalla-salao.webp', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'valhalla-aurora', name: 'Aurora de Valhalla', src: '/profile-covers/valhalla-aurora.webp', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'valhalla-fiorde', name: 'Fiorde de Valhalla', src: '/profile-covers/valhalla-fiorde.webp', rewardOnly: 'Passe da Temporada 1, trilha gratuita' },
  { key: 'valhalla-yggdrasil', name: 'Yggdrasil', src: '/profile-covers/valhalla-yggdrasil.webp', rewardOnly: 'Passe da Temporada 1, trilha Premium' },
  { key: 'cover-jardim-de-jade', name: 'Jardim de Jade', src: '/profile-covers/jardim-de-jade.webp', rewardOnly: 'Evento Jardim de Jade' },
  { key: 'cover-prisma-fraturado', name: 'Prisma Fraturado', src: '/profile-covers/prisma-fraturado.webp', rewardOnly: 'Evento Prisma Fraturado' },
  { key: 'cover-reliquia-do-deserto', name: 'Relíquia do Deserto', src: '/profile-covers/reliquia-do-deserto.webp', rewardOnly: 'Evento Relíquia do Deserto' },
  { key: 'cover-noites-de-neon', name: 'Noites de Neon', src: '/profile-covers/noites-de-neon.webp', rewardOnly: 'Evento Noites de Neon' },
  { key: 'olimpo-mosaico', name: 'Mosaico do Olimpo', src: '/profile-covers/olimpo-mosaico.webp', rewardOnly: 'Panteão do Olimpo, 18 selos' },
  { key: 'olimpo-trono', name: 'Trono dos Deuses', src: '/profile-covers/olimpo-trono.webp', rewardOnly: 'Panteão do Olimpo, 4 Domínios' },
  { key: 'olimpo-templo', name: 'Noite no Templo', src: '/profile-covers/olimpo-templo-noite.webp', rewardOnly: 'Loja do evento Panteão do Olimpo' },
  { key: 'olimpo-agora', name: 'Ágora ao Amanhecer', src: '/profile-covers/olimpo-agora-alvorada.webp', rewardOnly: 'Loja do evento Panteão do Olimpo' },
  { key: 'olimpo-forja', name: 'Forja de Hefesto', src: '/profile-covers/olimpo-forja.webp', rewardOnly: 'Loja do evento Panteão do Olimpo' },
  { key: 'gala-profile-cover', name: 'Estádio da Bola de Ouro', src: '/profile-covers/gala-2026.webp', rewardOnly: 'Loja do evento Bola de Ouro' },
  // Ascensão dos Deuses (nível III de cada deus).
  ...ASCENSAO_GODS.map(god => ({ key: ascensaoKey(god.id), name: god.title, src: `/profile-covers/${ascensaoKey(god.id)}.webp`, rewardOnly: 'Ascensão dos Deuses, nível III' })),
];

export const PROFILE_COVER_BY_KEY = new Map(PROFILE_COVER_PRESETS.map(cover => [cover.key, cover]));

export function getProfileCover(key: string) {
  return PROFILE_COVER_BY_KEY.get(key) ?? PROFILE_COVER_PRESETS[0];
}

export function isProfileCoverKey(key: unknown): key is string {
  return typeof key === 'string' && PROFILE_COVER_BY_KEY.has(key);
}
