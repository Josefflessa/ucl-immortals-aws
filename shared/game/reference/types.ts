// Consulta do jogo: o formato comum das seções. Cada entrada é derivada do catálogo que o motor usa
// (nada é escrito à mão aqui). Spec: docs/design/features/consulta-do-jogo.md.

export type ReferenceSectionId = 'tecnicos' | 'filosofia' | 'caracteristicas' | 'amuletos';

/** `tipo:nome`, como no guia (trait, shop, object, pack, amulet...) mais `school` e `concept` (arte da própria consulta). `pitch` é o desenho do campo. */
export type ReferenceIconRef = string;

/** Uma parte visual de um valor: um ícone e o texto (por exemplo, o ícone de créditos e "250"). */
export interface ReferencePart { icon?: ReferenceIconRef; text: string }

export interface ReferenceFact { label: string; value: string; icon?: ReferenceIconRef; /** Se existir, a tela mostra estas partes em vez de `value` (que segue valendo para a busca). */ parts?: ReferencePart[] }

export interface ReferenceTag { label: string; icon?: ReferenceIconRef }

/** Aponta para outra entrada (a tela resolve o título, a foto ou o emblema pelo índice). */
export interface ReferenceLink { section: ReferenceSectionId; id: string; /** Por que a entrada aparece aqui (mostrado sob o título). Sem ela, o cartão mostra só o nome. */ note?: string }

/** Um cartão de texto do detalhe. `prime` pinta de dourado. Os `links` viram fotos, emblemas ou ícones clicáveis. */
export interface ReferenceBlock {
  heading?: string;
  lines: string[];
  tone?: 'prime';
  icon?: ReferenceIconRef;
  links?: ReferenceLink[];
  /** Links como etiquetas pequenas (ícone e nome), em vez de cartões. */
  chips?: boolean;
}

/** Um bônus de técnico: quando vale, para quem e quanto (com Prime, se muda). */
export interface ReferenceEffect {
  title: string;
  kind: 'base' | 'special';
  when: string;
  who: string;
  values: Array<{ label: string; normal: number; prime?: number }>;
  text: string;
  primeText?: string;
}

export interface ReferenceEntry {
  id: string;
  title: string;
  /** Linha logo abaixo do título (o estilo do técnico, por exemplo). */
  subtitle?: string;
  icon?: ReferenceIconRef;
  /** Foto (técnico). Tem prioridade sobre o ícone na tela. */
  image?: string;
  /** Foto do técnico com o Prime ligado. */
  primeImage?: string;
  summary: string;
  /** Rótulos curtos que aparecem na lista e no topo do detalhe. */
  tags?: ReferenceTag[];
  /** Fotos de quem ensina (na lista das filosofias). */
  portraits?: Array<{ name: string; image: string }>;
  /** Cor de destaque (características trazem a do selo). Sem ela a tela usa a cor da seção. */
  accent?: string;
  /** Formação (id) desenhada no detalhe, com uma nota (o bônus de química). */
  formation?: string;
  formationNote?: string;
  effects?: ReferenceEffect[];
  facts: ReferenceFact[];
  blocks: ReferenceBlock[];
  /** "Veja também": links que não estão em nenhum bloco. */
  links: ReferenceLink[];
  /** Termos extras para a busca (o título e o resumo já entram). */
  keywords: string[];
}

export interface ReferenceSection {
  id: ReferenceSectionId;
  title: string;
  icon: ReferenceIconRef;
  /** Arquivos de regra que a seção lê (caminhos a partir da raiz do repositório). */
  fontes: string[];
  entries: ReferenceEntry[];
}
