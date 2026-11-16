// Consulta do jogo: o formato comum das seções. Cada entrada é derivada do catálogo que o motor usa
// (nada é escrito à mão aqui). Spec: docs/design/features/consulta-do-jogo.md.

export type ReferenceSectionId = 'tecnicos' | 'filosofia' | 'caracteristicas' | 'glossario';

export interface ReferenceFact { label: string; value: string }

/** Aponta para outra entrada (a tela resolve o título e o ícone pelo índice). */
export interface ReferenceLink { section: ReferenceSectionId; id: string }

/** `prime` pinta o bloco de dourado (o que muda com o Técnico Prime). */
export interface ReferenceBlock { heading?: string; lines: string[]; tone?: 'prime' }

export interface ReferenceEntry {
  id: string;
  title: string;
  /** `tipo:nome`, o mesmo formato do guia (trait, coach, school). */
  icon?: string;
  /** Foto (técnico). Tem prioridade sobre o ícone na tela. */
  image?: string;
  summary: string;
  /** Rótulos curtos que aparecem na lista, para escolher sem abrir (formação, filosofia, pilares...). */
  tags?: string[];
  /** Cor de destaque (características trazem a do selo). Sem ela a tela usa a cor da seção. */
  accent?: string;
  facts: ReferenceFact[];
  blocks: ReferenceBlock[];
  links: ReferenceLink[];
  /** Termos extras para a busca (o título e o resumo já entram). */
  keywords: string[];
}

export interface ReferenceSection {
  id: ReferenceSectionId;
  title: string;
  lead: string;
  /** Arquivos de regra que a seção lê (caminhos a partir da raiz do repositório). */
  fontes: string[];
  entries: ReferenceEntry[];
}
