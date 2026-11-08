import { useIsPhone } from './useIsPhone';

/** What the hub calls its tabs in warning texts: the phone's bottom bar says Clube and Mercado, the desktop tabs say MEU CLUBE and MERCADO. */
export function useHubTabNames() {
  const phone = useIsPhone();
  return {
    club: phone ? 'Clube' : 'MEU CLUBE',
    clubName: phone ? 'Clube' : 'Meu clube',
    sell: phone ? 'Mercado' : 'MERCADO',
    tab: phone ? 'tela' : 'aba',
  };
}
