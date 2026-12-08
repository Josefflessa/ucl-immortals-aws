import { useContext } from 'react';
import { GameContext } from '../contexts/game/provider';

/** Modo Personalizado com a química desligada: as telas não mostram química geral nem individual. */
export const useChemistryOff = () => useContext(GameContext)?.state.ruleSet?.match.chemistry === false;
