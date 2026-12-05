// UCL Immortals — de onde veio cada cosmético e onde ele se equipa. Uma função pura sobre os catálogos
// (loja, eventos, temporadas, passe, evento principal, clubes do Álbum), usada pela aba Cosméticos do
// Inventário. Quando nenhum catálogo diz a origem, o texto é genérico ("Prêmio").
import { AVATAR_FRAME_BY_KEY, GAME_EVENTS } from './events';
import { clubOfRewardKey } from './clubRewards';
import { CLASH_SKIN_BY_KEY } from './clashSkins';
import { getCrest } from './crests';
import { GOAL_SKIN_BY_KEY } from './goalSkins';
import { MAIN_EVENTS, mainEventStoreItems } from './mainEvents';
import { PANTEAO_APEX_MILESTONES, PANTEAO_SEAL_MILESTONES } from './panteao';
import { NAME_STYLE_BY_KEY } from './nameStyles';
import { DEFAULT_PITCH_KEY, PITCH_SKIN_BY_KEY } from './pitchSkins';
import { SEASON_PASSES, type PassCosmeticKind } from './seasonPass';
import { SEASON_THEMES } from './seasons';
import { PROFILE_COVER_BY_KEY } from '../profileCovers';
import { isBuiltInProfileAvatarKey, profileCrestIdFromAvatarKey, profilePlayerIdFromAvatarKey } from '../profileAvatars';
import { DEFAULT_REACTION_SET, REACTIONS, isReactionId } from '../reactions';

export type CosmeticKind = PassCosmeticKind;
/** Onde se equipa: o perfil (Personalizar) ou o próprio Inventário (cosméticos de competição). */
export type CosmeticWhere = 'profile' | 'inventory';

export interface CosmeticInfo {
  kind: CosmeticKind;
  key: string;
  name: string;
  /** Como a conta ganhou ou pode ganhar: uma frase curta. */
  origin: string;
  where: CosmeticWhere;
}

export const COSMETIC_KIND_LABEL: Record<CosmeticKind, string> = {
  'avatar-frame': 'Moldura',
  'profile-cover': 'Capa',
  'name-style': 'Estilo de nome',
  pitch: 'Gramado',
  'goal-skin': 'Tela de gol',
  'clash-skin': 'Abertura da partida',
  reaction: 'Reação',
};

export function cosmeticWhere(kind: CosmeticKind): CosmeticWhere {
  return kind === 'avatar-frame' || kind === 'profile-cover' || kind === 'name-style' ? 'profile' : 'inventory';
}

function catalogName(kind: CosmeticKind, key: string): string | null {
  switch (kind) {
    case 'avatar-frame': return AVATAR_FRAME_BY_KEY.get(key)?.name ?? null;
    case 'profile-cover': return PROFILE_COVER_BY_KEY.get(key)?.name ?? null;
    case 'name-style': return NAME_STYLE_BY_KEY.get(key)?.name ?? null;
    case 'pitch': return key === DEFAULT_PITCH_KEY ? 'Clássico' : PITCH_SKIN_BY_KEY.get(key)?.name ?? null;
    case 'goal-skin': return GOAL_SKIN_BY_KEY.get(key)?.name ?? null;
    case 'clash-skin': return CLASH_SKIN_BY_KEY.get(key)?.name ?? null;
    case 'reaction': return isReactionId(key) ? REACTIONS.find(reaction => reaction.id === key)!.label : null;
  }
}

const shopText = (value?: number) => (value !== undefined ? `Loja, ${value.toLocaleString('pt-BR')} moedas` : null);

/** Texto do catálogo do próprio item: preço da loja ou a nota de prêmio. */
function catalogOrigin(kind: CosmeticKind, key: string): string | null {
  switch (kind) {
    case 'avatar-frame': { const frame = AVATAR_FRAME_BY_KEY.get(key); return frame ? shopText(frame.shopPrice) ?? frame.rewardOnly ?? null : null; }
    case 'profile-cover': { const cover = PROFILE_COVER_BY_KEY.get(key); return cover ? shopText(cover.shopPrice) ?? cover.rewardOnly ?? 'Inicial' : null; }
    case 'name-style': return shopText(NAME_STYLE_BY_KEY.get(key)?.shopPrice);
    case 'pitch': { const pitch = PITCH_SKIN_BY_KEY.get(key); return pitch ? shopText(pitch.shopPrice) ?? pitch.eventOnly ?? null : null; }
    case 'goal-skin': { const skin = GOAL_SKIN_BY_KEY.get(key); return skin ? shopText(skin.shopPrice) ?? skin.earnedIn ?? null : null; }
    case 'clash-skin': { const skin = CLASH_SKIN_BY_KEY.get(key); return skin ? shopText(skin.shopPrice) ?? skin.earnedIn ?? null : null; }
    case 'reaction': return null;
  }
}

function originOf(kind: CosmeticKind, key: string): string {
  // Passe da temporada: o nível e a trilha são os dados mais específicos.
  for (const pass of Object.values(SEASON_PASSES)) {
    for (const track of ['free', 'premium'] as const) {
      const level = Object.entries(pass[track]).find(([, reward]) => reward.kind === 'cosmetic' && reward.cosmetic === kind && reward.key === key)?.[0];
      if (level) {
        const theme = SEASON_THEMES[pass.season];
        return `Passe da Temporada ${pass.season}${theme ? ` (${theme.name})` : ''}, trilha ${track === 'free' ? 'gratuita' : 'Premium'}, nível ${level}`;
      }
    }
  }
  if (kind === 'avatar-frame' || kind === 'profile-cover') {
    const clubId = clubOfRewardKey(key);
    if (clubId) return `Página de ${getCrest(clubId)?.name ?? 'clube'} completa no Álbum`;
    const season = Object.entries(SEASON_THEMES).find(([, theme]) => (kind === 'avatar-frame' ? theme.frameKey : theme.coverKey) === key);
    if (season) return `Prêmio do Top ${kind === 'avatar-frame' ? 3 : 2} da Temporada ${season[0]}`;
  }
  if (kind === 'name-style' && key.startsWith('ascensao-')) return 'Ascensão dos Deuses, nível I';
  const seals = PANTEAO_SEAL_MILESTONES.find(milestone => milestone.cosmetics?.some(item => item.kind === kind && item.key === key));
  if (seals) return `Panteão do Olimpo, ${seals.at} selos`;
  const dominions = PANTEAO_APEX_MILESTONES.find(milestone => milestone.cosmetics?.some(item => item.kind === kind && item.key === key));
  if (dominions) return `Panteão do Olimpo, ${dominions.at} Domínios`;
  const event = GAME_EVENTS.find(item => {
    switch (kind) {
      case 'avatar-frame': return item.frameKey === key;
      case 'profile-cover': return item.rewardProfileCoverKey === key;
      case 'name-style': return item.rewardNameStyleKey === key || (item.rewardNameStyles?.includes(key) ?? false);
      case 'pitch': return item.rewardPitchKey === key;
      case 'clash-skin': return item.rewardClashSkinKey === key || (item.choices?.some(choice => choice.rewardClashSkinKey === key) ?? false);
      default: return false;
    }
  });
  if (event) return `Evento ${event.name}`;
  const main = MAIN_EVENTS.find(item => Object.values(mainEventStoreItems(item)).some(store => 'cosmeticKey' in store && store.kind === kind && store.cosmeticKey === key));
  if (main) return `Loja do evento principal ${main.name}`;
  if (kind === 'reaction' && (DEFAULT_REACTION_SET as readonly string[]).includes(key)) return 'Reação inicial';
  if (kind === 'pitch' && key === DEFAULT_PITCH_KEY) return 'Padrão de toda conta';
  return catalogOrigin(kind, key) ?? 'Prêmio';
}

/** Nome, origem e onde equipar. Devolve null para uma chave que não existe no catálogo (nem clube do Álbum). */
export function cosmeticInfo(kind: CosmeticKind, key: string): CosmeticInfo | null {
  const clubId = kind === 'avatar-frame' || kind === 'profile-cover' ? clubOfRewardKey(key) : null;
  const name = catalogName(kind, key) ?? (clubId ? getCrest(clubId)?.name ?? 'Clube' : null);
  if (!name) return null;
  return { kind, key, name, origin: originOf(kind, key), where: cosmeticWhere(kind) };
}

/** Origem de uma foto de perfil: personagem inicial, carta nível 5 do Álbum ou página de clube completa. Null para uma chave desconhecida. */
export function avatarOrigin(key: string): string | null {
  if (isBuiltInProfileAvatarKey(key)) return 'Inicial';
  if (profilePlayerIdFromAvatarKey(key)) return 'Carta de nível 5 no Álbum';
  const clubId = profileCrestIdFromAvatarKey(key);
  return clubId ? `Página de ${getCrest(clubId)?.name ?? 'clube'} completa no Álbum` : null;
}
