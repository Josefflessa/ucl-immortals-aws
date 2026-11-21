// Histórico das competições personalizadas: leitura paginada e gravação do solo (o online é gravado pelo servidor da sala).
import { api, type CompetitionHistoryEntry } from '../contexts/AccountContext';

export interface CustomHistoryPage {
  history: CompetitionHistoryEntry[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export const getCustomHistory = (page: number, season: number | null = null): Promise<CustomHistoryPage> =>
  api<CustomHistoryPage>(`/api/account/custom-history?page=${encodeURIComponent(String(page))}${season === null ? '' : `&season=${encodeURIComponent(String(season))}`}`);

/** Grava a competição solo personalizada. A chave de origem barra duplicata, então repetir é seguro. */
export async function saveCustomHistory(payload: object): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await api('/api/account/custom-history', { method: 'POST', body: JSON.stringify(payload) });
      return;
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if ((status !== undefined && status < 500) || attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt === 0 ? 400 : 1200));
    }
  }
}
