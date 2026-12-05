// UCL Immortals — áreas bloqueadas do modo sem conta.
// Quem não tem conta vê as mesmas áreas da conta, com cadeado. Ao tocar em uma delas, abre este aviso,
// que leva para o cadastro (ou para a entrada, se a pessoa já tem conta).

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Lock, UserPlus } from 'lucide-react';
import { Button, GameModal } from '../../design-system';
import { useGame } from '../../contexts/GameContext';

export interface AccountGateFeature {
  /** Nome da área, como aparece na barra de abas ou no card. */
  title: string;
  /** Uma frase sobre o que a conta libera nessa área. */
  description: string;
}

/** Modo com que a tela de conta abre na próxima vez que for mostrada (cadastro ou entrada). */
let pendingAuthMode: 'login' | 'register' | null = null;

/** Lê e limpa a intenção de abrir a tela de conta em "criar conta" ou em "entrar". */
export function takeAuthModeIntent(): 'login' | 'register' {
  const mode = pendingAuthMode ?? 'login';
  pendingAuthMode = null;
  return mode;
}

/** Áreas da barra de abas que exigem conta (o início é sempre livre). */
export const GUEST_TAB_FEATURES: Record<string, AccountGateFeature> = {
  store: { title: 'Mercado', description: 'Compre pacotes e cosméticos. Suas compras e seu saldo ficam salvos na sua conta.' },
  inventory: { title: 'Inventário', description: 'Seus pacotes, envelopes e itens guardados ficam na sua conta.' },
  records: { title: 'Rankings', description: 'Dispute as temporadas mensais e veja sua posição entre os treinadores.' },
  friends: { title: 'Social', description: 'Adicione amigos, convide para salas e troque cartas com eles.' },
};

/** Sala e entrar em sala exigem conta, e salvar modelo também. O solo (Clássico e Personalizado) fica livre para o visitante, só que sem salvar nada. */
export const GUEST_PLAY_FEATURES: Record<'room' | 'join' | 'saveModel', AccountGateFeature> = {
  saveModel: { title: 'Salvar modelo', description: 'Para guardar suas regras e jogar de novo quando quiser, crie uma conta ou entre na sua.' },
  room: { title: 'Multiplayer', description: 'Para criar uma sala e jogar com amigos, crie uma conta ou entre na sua.' },
  join: { title: 'Multiplayer', description: 'Para entrar numa sala, crie uma conta ou entre na sua.' },
};

/** What each locked card of the home offers an account (the copy of the "precisa de conta" notice). */
export const HOME_LOCKED_FEATURES: Record<'rankings' | 'season' | 'dailyRewards' | 'events' | 'achievements' | 'history', AccountGateFeature> = {
  rankings: { title: 'Rankings', description: 'Dispute as temporadas mensais e veja sua posição entre os treinadores.' },
  season: { title: 'Temporada', description: 'Suba no passe da temporada, cumpra missões e ganhe prêmios exclusivos. O progresso fica guardado na sua conta.' },
  dailyRewards: { title: 'Recompensa diária', description: 'Um pacote por dia, e quanto mais dias seguidos, mais pacotes. A sequência fica guardada na sua conta.' },
  events: { title: 'Eventos', description: 'Desafios com prêmios exclusivos, com seu progresso salvo na conta.' },
  achievements: { title: 'Conquistas', description: 'Metas e níveis de carreira que acompanham tudo o que você jogou.' },
  history: { title: 'Histórico', description: 'Todos os seus resultados, salvos na sua conta.' },
};

interface AccountGateContextValue {
  requireAccount: (feature: AccountGateFeature) => void;
}

const AccountGateContext = createContext<AccountGateContextValue>({ requireAccount: () => undefined });

/** Abre o aviso "precisa de conta" para a área tocada. Sem provedor, não faz nada. */
export function useAccountGate(): AccountGateContextValue {
  return useContext(AccountGateContext);
}

export function AccountGateProvider({ children }: { children: ReactNode }) {
  const { dispatch } = useGame();
  // Guarda a última área para o aviso não ficar vazio enquanto fecha.
  const [feature, setFeature] = useState<AccountGateFeature | null>(null);
  const [lastFeature, setLastFeature] = useState<AccountGateFeature | null>(null);
  const requireAccount = useCallback((next: AccountGateFeature) => {
    setLastFeature(next);
    setFeature(next);
  }, []);
  const value = useMemo(() => ({ requireAccount }), [requireAccount]);
  const shown = feature ?? lastFeature;

  const goTo = (mode: 'login' | 'register') => {
    pendingAuthMode = mode;
    setFeature(null);
    dispatch({ type: 'SET_PHASE', phase: 'account' });
  };

  return (
    <AccountGateContext.Provider value={value}>
      {children}
      <GameModal
        open={feature !== null}
        onOpenChange={open => { if (!open) setFeature(null); }}
        title="Precisa de conta"
        footer={(
          <div className="flex w-full flex-col gap-2">
            <Button type="button" intent="primary" size="large" block onClick={() => goTo('register')}>
              <UserPlus size={18} aria-hidden="true" /> CRIAR CONTA
            </Button>
            <div className="grid grid-cols-[1.4fr_1fr] gap-2">
              <Button type="button" intent="secondary" block onClick={() => goTo('login')} className="min-h-11 whitespace-nowrap">
                Já tenho conta
              </Button>
              <Button type="button" intent="ghost" block onClick={() => setFeature(null)} className="min-h-11">Agora não</Button>
            </div>
          </div>
        )}
      >
        {shown ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="grid size-14 place-items-center rounded-full border border-[var(--ui-brand-line)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]" aria-hidden="true">
              <Lock size={24} />
            </span>
            <div className="space-y-2">
              <p className="font-display text-title-sm uppercase leading-none tracking-caps text-[var(--ui-text)]">{shown.title}</p>
              <p className="text-body-sm text-[var(--ui-text-muted)]">{shown.description}</p>
            </div>
          </div>
        ) : null}
      </GameModal>
    </AccountGateContext.Provider>
  );
}
