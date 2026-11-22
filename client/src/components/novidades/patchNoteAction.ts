import type { PatchNoteTarget } from '@shared/patchNotes';
import type { GameAction } from '../../contexts/game/state';

export function patchNoteAction(target: PatchNoteTarget): GameAction {
  switch (target) {
    case 'album-catalogo': return { type: 'SET_PHASE', phase: 'album', patchNoteTarget: target };
    case 'loja-amuletos': return { type: 'SET_PHASE', phase: 'store', patchNoteTarget: target };
    case 'conquistas-premios': return { type: 'SET_PHASE', phase: 'achievements', patchNoteTarget: target };
    case 'temporada-missoes': return { type: 'SET_PHASE', phase: 'season', patchNoteTarget: target };
    case 'guia-caracteristicas': return { type: 'SET_PHASE', phase: 'como_jogar', patchNoteTarget: target };
    case 'mini-evento-neon': return { type: 'SET_PHASE', phase: 'mini_events', patchNoteTarget: target };
    case 'inventario-cosmeticos': return { type: 'OPEN_INVENTORY', section: 'cosmetics' };
    case 'inventario-reacoes': return { type: 'OPEN_INVENTORY', section: 'cosmetics', cosmetic: 'reactions' };
    case 'inventario-telas-gol': return { type: 'OPEN_INVENTORY', section: 'cosmetics', cosmetic: 'goalSkin' };
    case 'inventario-aberturas': return { type: 'OPEN_INVENTORY', section: 'cosmetics', cosmetic: 'clashSkin' };
    case 'album': return { type: 'SET_PHASE', phase: 'album' };
    case 'loja': return { type: 'SET_PHASE', phase: 'store' };
    case 'eventos': return { type: 'SET_PHASE', phase: 'events' };
    case 'mini-eventos': return { type: 'SET_PHASE', phase: 'mini_events' };
    case 'conquistas': return { type: 'SET_PHASE', phase: 'achievements' };
    case 'temporada': return { type: 'SET_PHASE', phase: 'season' };
    case 'inventario': return { type: 'OPEN_INVENTORY' };
    case 'perfil': return { type: 'SET_ACCOUNT_SECTION', section: 'profile' };
    case 'ranking': return { type: 'SET_ACCOUNT_SECTION', section: 'records' };
    case 'amigos': return { type: 'SET_ACCOUNT_SECTION', section: 'friends' };
    case 'guia': return { type: 'SET_PHASE', phase: 'como_jogar' };
  }
}
