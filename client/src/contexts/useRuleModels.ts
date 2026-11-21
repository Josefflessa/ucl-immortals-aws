// Modelos de regras salvos na conta (Modo Personalizado). Lê ao abrir e mantém a lista em memória:
// 1 consulta ao abrir, 1 gravação por salvar ou apagar. A última lista fica guardada por conta, então reabrir a tela mostra
// os modelos na hora (sem piscar "carregando") e a consulta só atualiza por baixo.
import { useCallback, useEffect, useState } from 'react';
import type { RuleSet, SavedRuleModel } from '@shared/game/ruleset';
import { api } from './AccountContext';

let lastList: { accountId: string; models: SavedRuleModel[] } | null = null;

export function useRuleModels(accountId: string | null) {
  const enabled = !!accountId;
  const [models, setModelsState] = useState<SavedRuleModel[] | null>(() => (accountId && lastList?.accountId === accountId ? lastList.models : null));
  const [error, setError] = useState('');
  const setModels = useCallback((next: SavedRuleModel[] | ((current: SavedRuleModel[] | null) => SavedRuleModel[])) => {
    setModelsState(current => {
      const value = typeof next === 'function' ? next(current) : next;
      if (accountId) lastList = { accountId, models: value };
      return value;
    });
  }, [accountId]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    api<{ models: SavedRuleModel[] }>('/api/account/rule-models')
      .then(result => { if (!cancelled) setModels(result.models); })
      .catch(reason => { if (!cancelled) { setModels([]); setError(reason instanceof Error ? reason.message : 'Não foi possível carregar seus modelos.'); } });
    return () => { cancelled = true; };
  }, [enabled, setModels]);

  const save = useCallback(async (id: string, name: string, rules: RuleSet): Promise<SavedRuleModel> => {
    const { model } = await api<{ model: SavedRuleModel }>(`/api/account/rule-models/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ name, rules }) });
    setModels(current => [model, ...(current ?? []).filter(item => item.id !== id)]);
    return model;
  }, [setModels]);

  const remove = useCallback(async (id: string) => {
    await api(`/api/account/rule-models/${encodeURIComponent(id)}`, { method: 'DELETE' });
    setModels(current => (current ?? []).filter(item => item.id !== id));
  }, [setModels]);

  return { models, error, save, remove };
}

/** Id novo para um modelo (6 a 40 letras e números, como o servidor exige). */
export const newRuleModelId = () => `m${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
