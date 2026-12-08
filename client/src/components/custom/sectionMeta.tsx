// As mesas do editor do Modo Personalizado: nomes, grupos (os três degraus da navegação) e o índice da busca de regras.
import type { ReactNode } from 'react';
import { ObjIcon } from '../../design-system';
import TraitIcon from '../game/TraitIcon';

export type SectionId = 'mode' | 'match' | 'bots' | 'build' | 'pool' | 'traits' | 'staff' | 'club' | 'economy';

export const SECTION_LABELS: Record<SectionId, string> = { mode: 'Modo', match: 'Partida', bots: 'Bots', build: 'Montagem', pool: 'Jogadores', traits: 'Características', staff: 'Comando', club: 'Projetos', economy: 'Economia' };
export const SECTION_GROUPS: { label: string; sections: SectionId[] }[] = [
  { label: 'Competição', sections: ['mode', 'match', 'bots'] },
  { label: 'Elenco', sections: ['build', 'pool', 'traits'] },
  { label: 'Clube', sections: ['staff', 'club', 'economy'] },
];
export const SECTION_ORDER: SectionId[] = SECTION_GROUPS.flatMap(group => group.sections);

/** Três medalhões de características lado a lado, o do meio na frente. */
function TraitTrio({ size }: { size: number }) {
  const medal = Math.round(size * 0.72);
  return (
    <span aria-hidden="true" className="relative inline-flex items-center justify-center" style={{ width: size + 14, height: size }}>
      <TraitIcon trait="idolo" size={medal} className="absolute left-0 -rotate-6 opacity-90" style={{ top: size * 0.16 }} />
      <TraitIcon trait="noe" size={medal} className="absolute right-0 rotate-6 opacity-90" style={{ top: size * 0.16 }} />
      <TraitIcon trait="coringa" size={Math.round(size * 0.86)} className="absolute z-10" style={{ left: (size + 14 - size * 0.86) / 2, top: size * 0.07 }} />
    </span>
  );
}

export function SectionArt({ id, size = 28 }: { id: SectionId; size?: number }): ReactNode {
  switch (id) {
    case 'mode': return <ObjIcon name="trofeu" size={size} />;
    case 'match': return <ObjIcon name="apito" size={size} />;
    case 'bots': return <ObjIcon name="bots" size={size} />;
    case 'build': return <ObjIcon name="cartas" size={size} />;
    case 'pool': return <ObjIcon name="jogadores" size={size} />;
    case 'traits': return <TraitTrio size={size} />;
    case 'staff': return <ObjIcon name="prancheta" size={size} />;
    case 'club': return <ObjIcon name="clube" size={size} />;
    case 'economy': return <ObjIcon name="carteira" size={size} />;
  }
}

export const RULE_INDEX: ReadonlyArray<{ label: string; section: SectionId; keywords: string }> = [
  { label: 'Competição ou Sobrevivência', section: 'mode', keywords: 'tipo de jogo corrida infinita ondas chefe vidas roguelike' },
  { label: 'Formato, times e mata-mata', section: 'mode', keywords: 'liga copa grupos playoff turnos final ida volta' },
  { label: 'Pontos da tabela e desempate', section: 'mode', keywords: 'vitoria empate derrota saldo gols' },
  { label: 'Lesões, cartões e suspensões', section: 'match', keywords: 'amarelo vermelho falta medico' },
  { label: 'Prorrogação e pênaltis', section: 'match', keywords: 'penalti mata-mata' },
  { label: 'Química do time', section: 'match', keywords: 'entrosamento quimica' },
  { label: 'Evolução dos jogadores', section: 'match', keywords: 'evoluir xp especializacao crescimento' },
  { label: 'Relógio e intervalo tático', section: 'match', keywords: 'duracao tempo substituicoes pausa' },
  { label: 'Dificuldade e evolução dos bots', section: 'bots', keywords: 'adversarios bronze prata ouro lendario imortal curva forca inicial final porcentagem unicas overall entrosamento' },
  { label: 'Como montar (Draft, Leilão, Álbum)', section: 'build', keywords: 'leilao hibrido sorteado vetos tempo orcamento lote' },
  { label: 'Banco e reservas', section: 'build', keywords: 'elenco limite reservas' },
  { label: 'Origem, raridades, países e clubes', section: 'pool', keywords: 'jogadores catalogo album nota minima maxima overall' },
  { label: 'Bônus do Álbum', section: 'pool', keywords: 'estrelas nivel pagina justo nivelado' },
  { label: 'Características especiais', section: 'traits', keywords: 'variantes chance' },
  { label: 'Formações e táticas', section: 'staff', keywords: 'esquema plano gatilho' },
  { label: 'Técnicos, Prime e filosofia', section: 'staff', keywords: 'treinador escudo' },
  { label: 'Projetos do clube', section: 'club', keywords: 'estadio medico recrutamento nivel' },
  { label: 'Missões da competição', section: 'club', keywords: 'mural' },
  { label: 'Créditos iniciais e palpites', section: 'economy', keywords: 'apostas teto vitoria gol' },
  { label: 'Loja da competição e preços', section: 'economy', keywords: 'pacotes unica caca-talentos turbinar venda reservas' },
  { label: 'Recrutamento entre rodadas', section: 'economy', keywords: 'ofertas reforcos' },
  { label: 'Mercado e trocas online', section: 'economy', keywords: 'anuncios transferir negociacao humanos' },
];
