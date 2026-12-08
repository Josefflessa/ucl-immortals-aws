// Novidades (patch notes): uma versão por semana, com o que mudou no jogo, só o que o jogador percebe, da versão mais nova para a mais antiga.
// Regras de escrita e de geração: docs/design/features/patch-notes.md e a skill ucl-immortals-feature-workflow.
// Texto em português simples, sem jargão e sem ponto e vírgula. As imagens são caminhos de client/public.

import { AMULETS } from './game/amulets';
import type { InventoryGrant } from './game/inventory';

export type PatchNoteKind = 'novo' | 'equilibrio' | 'correcao';

/** Telas que o botão "Abrir" de um item pode levar. O cliente traduz cada uma para a fase ou aba. */
export type PatchNoteTarget = 'album' | 'album-catalogo' | 'loja' | 'loja-amuletos' | 'conquistas-premios' | 'temporada-missoes' | 'guia-caracteristicas' | 'inventario-cosmeticos' | 'inventario-reacoes' | 'inventario-telas-gol' | 'inventario-aberturas' | 'mini-evento-neon' | 'eventos' | 'mini-eventos' | 'conquistas' | 'temporada' | 'inventario' | 'perfil' | 'ranking' | 'amigos' | 'guia';

export interface PatchNoteItem {
  tipo: PatchNoteKind;
  /** A frase do item, curta, que aparece sempre. */
  texto: string;
  imagem?: string;
  abrir?: PatchNoteTarget;
  /** Explicação que abre ao tocar no item: frases curtas, uma por linha, com os números e as regras que o jogador precisa. */
  detalhe?: readonly string[];
  /** Id do item dentro da versão. Obrigatório com `resgate`, único na versão. */
  id?: string;
  /** Itens que o botão "Resgatar" entrega ao Inventário, uma vez por conta. O servidor lê esta mesma lista. */
  resgate?: readonly InventoryGrant[];
}

export interface PatchNoteVersion {
  /** Data da segunda-feira da semana e um apelido, por exemplo `2026-11-09-valhalla`. Único. */
  id: string;
  /** AAAA-MM-DD da segunda-feira da semana. Uma versão reúne a semana toda, as coisas pequenas se acumulam nela. */
  data: string;
  titulo: string;
  /** Último commit incluído: a base da próxima versão. */
  commit: string;
  /** Abre o aviso ao entrar (no máximo um por dia e um por versão) e, com `publicadaEm`, manda o push de novidades. */
  destaque: boolean;
  /**
   * Quando a versão foi publicada, em ISO com fuso (ex.: `2026-11-21T22:00:00-03:00`). Só se preenche ao fechar a versão com o ok do usuário.
   * Uma versão com `destaque` e esta data manda **um** push "Novidades" a quem tem o aviso ligado, a partir deste instante e por até
   * `PATCH_NOTE_PUSH_WINDOW_MS` (cobre o intervalo até o deploy). Itens somados depois não mandam outro push.
   */
  publicadaEm?: string;
  imagem?: string;
  itens: PatchNoteItem[];
}

export const PATCH_NOTE_MAX_ITEMS = 24;
/** Por quanto tempo depois de `publicadaEm` o push de novidades ainda pode sair (o envio é único por versão). */
export const PATCH_NOTE_PUSH_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

/** O instante de publicação em ms, ou null sem a data ou com data inválida. */
export function patchNotePublishedAt(version: Pick<PatchNoteVersion, 'publicadaEm'>): number | null {
  if (!version.publicadaEm) return null;
  const at = Date.parse(version.publicadaEm);
  return Number.isFinite(at) ? at : null;
}
export const PATCH_NOTE_MAX_DETAIL_LINES = 6;

export const PATCH_NOTE_KIND_LABEL: Record<PatchNoteKind, string> = {
  novo: 'Novidades',
  equilibrio: 'Equilíbrio',
  correcao: 'Correções',
};

export const PATCH_NOTES: readonly PatchNoteVersion[] = [
  {
    id: '2026-12-07-personalizado', data: '2026-12-07', titulo: 'Modo Personalizado e sala online',
    commit: 'a definir', destaque: false, itens: [
      { tipo: 'novo', texto: 'O editor do Modo Personalizado foi refeito e a Sobrevivência virou um tipo de jogo.', imagem: '/objects/paleta.webp', detalhe: ['As regras ficam em nove mesas, em três grupos: Competição, Elenco e Clube.', 'Na mesa Modo você escolhe entre Competição e Sobrevivência.', 'Na Sobrevivência somem formato, recrutamento, créditos por partida, palpites e missões, e o leilão fica bloqueado.', 'Projetos do clube sem efeito com as regras escolhidas ficam marcados.'] },
      { tipo: 'novo', texto: 'A sala de espera online ficou mais clara, com o código para copiar e os jogadores lado a lado com as regras.', imagem: '/objects/pc.webp' },
      { tipo: 'novo', texto: 'O leilão online ganhou baralho fechado por posição, lance mínimo configurável e os lances presos embaixo no celular.', imagem: '/objects/leilao.webp', detalhe: ['Nova regra: Tamanho do leilão, de 1× a 5× (padrão 2×, o dobro das vagas de cada posição da sala).', 'As vagas de reserva entram divididas entre defesa, meio e ataque, com opção para mostrar ou esconder quantas cartas ainda vêm por setor.', 'No fim, as vagas vazias recebem as cartas que ninguém quis, então passar demais custa caro.', 'Toque num rival no topo para ver o elenco dele, e mova seus jogadores entre campo e banco em tempo real.', 'Depois de cada arremate, a mesa vê quem levou antes de o relógio do próximo lote correr.', 'Quem sai da sala não trava mais o leilão.'] },
      { tipo: 'novo', texto: 'No leilão você define a chance de cada raridade nos lotes.', imagem: '/objects/leilao.webp', detalhe: ['Cada raridade ganha uma cota exata de lotes, e a soma fica sempre em 100%.', 'Ao mexer numa chance, a diferença é repartida entre as outras.', 'Se o pool não tiver cartas suficientes de uma raridade, o leilão completa com as outras.'] },
      { tipo: 'novo', texto: 'O Modo Personalizado pode esconder partes das cartas enquanto o elenco é montado, até a revisão.', imagem: '/objects/cartas.webp', detalhe: ['Escolha entre overall e atributos, clube, país, posição e raridade, quantos quiser.', 'O sorteio por país e por clube não deixa esconder o que ele já anuncia.', 'As posições secundárias ao lado da carta também somem, e a raridade escondida deixa a cor delas neutra.'] },
      { tipo: 'novo', texto: 'No Modo Personalizado, o que você desliga some das telas: projetos, palpites, loja e venda de jogadores.', imagem: '/objects/loja.webp', detalhe: ['Nova regra: desligar o plano de jogo, as trocas automáticas de tática na partida.', 'Sem projetos, o Meu clube mostra só o time.', 'Sem palpites, os botões de apostar não aparecem.', 'Sem loja e sem venda, a aba Mercado some.', 'Nova regra: desligar a venda de jogadores.'] },
      { tipo: 'novo', texto: 'O Modo Personalizado pode mostrar todas as partidas da rodada ao vivo, sem você entrar no seu jogo.', imagem: '/objects/opt-draft.webp', detalhe: ['Ligue Acompanhar todas as partidas na mesa Partida.', 'Cada card corre o relógio e sobe o placar, e abre para mostrar gols, cartões e lesões.', 'Prorrogação e pênaltis também aparecem, cobrança por cobrança.', 'Fica nos cards de sempre da rodada, e depois que acaba o seu jogo também tem Assistir jogo.', 'Vale no solo e online, na liga e no mata-mata.', 'A velocidade segue o relógio da partida e não convive com o intervalo tático.'] },
      { tipo: 'novo', texto: 'Com a química desligada no Modo Personalizado, ela some de todas as telas.', imagem: '/objects/cartas.webp', detalhe: ['Some o painel de química do time, a química individual na ficha do jogador e as linhas de ligação no campo.'] },
    ],
  },
  {
    id: '2026-11-30-panteao', data: '2026-11-30', titulo: 'Ajustes do Panteão',
    commit: 'a definir', destaque: false, itens: [
      { tipo: 'novo', texto: 'O bônus de fim de semana agora alterna entre moedas e recompensa em dobro.', imagem: '/amuletos/recompensa.webp', detalhe: ['De sexta a domingo, um fim de semana dobra as moedas da competição e o seguinte dobra o envelope e o pacote.', 'Soma com Cofre em Dobro e Recompensa em Dobro.', 'Este fim de semana é de recompensa.'] },
      { tipo: 'novo', texto: 'A Ascensão dos Deuses chega ao Panteão com um conjunto de peças para cada deus.', imagem: '/frames/ascensao-zeus.webp', abrir: 'eventos', detalhe: [
        'Abre quando você tiver a Oferenda, a Bênção e o Ápice dos 13 deuses.',
        'Todos os deuses abrem juntos, com três níveis cada, e as provas contam a partir da abertura.',
        'Cada nível pede uma prova nova e Ambrosia: 500, 800 e 1.000.',
        'O nível I dá um estilo de nome, o II uma moldura com a foto de perfil do deus e o III uma capa de perfil e a tela de gol.',
        'O patrono pede 30% menos nas provas do próprio deus.',
      ] },
      { tipo: 'novo', texto: 'Prometeu ganhou um Ápice.', imagem: '/events/olimpo-prometeu.webp', abrir: 'eventos', detalhe: [
        'Vença o Imortal com todas as vitórias, sem sofrer gol e com 160 gols ou mais.',
        'Vale 1 Domínio, como o Ápice dos outros deuses.',
      ] },
      { tipo: 'novo', texto: 'Os bots ganharam mais clubes e evolução visível nas cartas.', imagem: '/objects/bots.webp', detalhe: ['O bônus de cada fase aumenta os atributos e o Geral dos jogadores.', 'As cartas podem ultrapassar 99 de Geral.', 'O reforço aleatório de +4 foi removido.', 'A tela de dificuldade mostra o Geral médio, a química e a evolução dos bots de cada nível.'] },
      { tipo: 'novo', texto: 'O Modo Personalizado ganhou cenas para os sorteios.', imagem: '/objects/opt-pais.webp', detalhe: ['As regras sorteadas aparecem uma a uma antes do editor.', 'O elenco sorteado e as primeiras cartas do Híbrido são reveladas antes da revisão ou do draft.', 'O clube sorteado ganhou o tambor de escudos, como o país.', 'O tambor de país só aparece quando um país foi sorteado no draft.', 'Toque para ir ao próximo ou use Pular tudo.', 'As cenas ocupam a tela inteira, com barra de progresso e carta em destaque.'] },
      { tipo: 'correcao', texto: 'O Modo Personalizado respeita melhor as opções liberadas.', imagem: '/objects/opt-draft.webp', detalhe: ['O teto de nota do elenco foi removido.', 'As ofertas da loja respeitam as cartas liberadas.', 'O draft mantém opções disponíveis ao sortear de novo e acompanha as mudanças no time.'] },
      { tipo: 'novo', texto: 'O Mercado ganhou vendedores: cada área tem o seu, com música própria, e eles lembram de você a cada visita.', imagem: '/shop/pacotes-portrait.webp', abrir: 'loja' },
      { tipo: 'novo', texto: 'O Modo Personalizado ganhou mais opções e um Modo Sobrevivência mais profundo.', imagem: '/objects/opt-draft.webp', detalhe: ['Configure os créditos por gol, saldo positivo e partida sem sofrer gol.', 'Escolha se o mata-mata também rende créditos.', 'Defina pontos, desempate, mural de missões, tempo do draft e itens da loja.', 'Sobrevivência virou uma corrida em atos: a cada onda você escolhe o caminho entre Confronto, Elite, Descanso, Mercado e Evento.', 'Elites e Chefes dão relíquias com efeitos que valem a corrida toda, e rivais fortes chegam com afixos.', 'Perder tira 1 vida e repete a onda, e Nova corrida volta ao elenco e aos créditos do início.'] },
      { tipo: 'correcao', texto: 'As missões da competição respeitam as regras do Modo Personalizado.', imagem: '/objects/opt-draft.webp', detalhe: ['O mural considera as características e outras opções liberadas para a competição.'] },
      { tipo: 'correcao', texto: 'A troca entre as cinco abas e a volta ao Início com campanha salva ficaram mais rápidas.', imagem: '/objects/cartas.webp', abrir: 'album', detalhe: ['Remover campanha apaga o progresso salvo e mantém você no Início.'] },
      { tipo: 'correcao', texto: 'Ajustamos partidas e o Modo Personalizado.', imagem: '/objects/opt-draft.webp', detalhe: ['O bônus do Estádio também vale na construção de jogadas em casa.', 'O bônus de Telê Santana por assistência e os efeitos das lesões continuam valendo nos pênaltis.', 'Goleiros também podem cometer faltas e receber cartões.', 'Duas versões do mesmo jogador no time aparecem com a versão no nome, como Mbappé (Única) e Mbappé (Lendário).', 'Gatilhos de cartão vermelho mudam a tática no momento da expulsão.', 'O Modo Personalizado ganhou mais opções de configuração e um sorteio que prioriza as posições naturais.'] },
      { tipo: 'equilibrio', texto: 'Ajustamos a influência das formações e das táticas na partida.', imagem: '/objects/opt-draft.webp', detalhe: ['A vantagem de formação influencia as chances criadas e a proteção do time.', 'Formações extremas continuam influenciando a partida.', 'Contra-ataque e defensivo receberam ajustes para equilibrar seus efeitos.'] },
      { tipo: 'novo', texto: 'A Prancheta permite avançar e recuar mais jogadores.', imagem: '/objects/opt-draft.webp', detalhe: ['Não há mais quantidade mínima de defensores ou atacantes na formação.'] },
      { tipo: 'correcao', texto: 'O mando e os bônus dos técnicos foram corrigidos no mata-mata.', imagem: '/objects/trofeu.webp', detalhe: ['O X1 Relâmpago do Time dos Sonhos é disputado como uma final, sem bônus de mando.'] },
      { tipo: 'equilibrio', texto: 'Resiliente conta todas as derrotas do time na competição.', imagem: '/objects/opt-draft.webp' },
      { tipo: 'equilibrio', texto: 'Noé agora recebe +5 em atributos e concede +5 de química por titular sem característica.', imagem: '/objects/opt-draft.webp', detalhe: ['Com Arca Cheia, os dois bônus sobem para +6.'] },
      { tipo: 'correcao', texto: 'O online ficou mais rápido e estável.', imagem: '/objects/opt-draft.webp', detalhe: ['Os convites para salas chegam mais rápido.', 'A confirmação de pronto responde mais rápido.', 'Alterações do time e negociações respondem mais rápido e ficam mais estáveis.'] },
      { tipo: 'novo', texto: 'O histórico ganhou filtros, favoritos e mais detalhes das competições online.', imagem: '/objects/historico.webp' },
      { tipo: 'novo', texto: 'A visualização do perfil agora tem uma opção para ver na horizontal no celular.', imagem: '/objects/paleta.webp', abrir: 'perfil' },
      { tipo: 'equilibrio', texto: 'O banner de Mbappé agora custa 50 Ambrosias e os amuletos da Loja do Panteão custam cinco vezes mais.', imagem: '/events/olimpo-ambrosia.webp', abrir: 'eventos', detalhe: [
        'Cofre em Dobro custa 250 Ambrosias.',
        'Titularidade em Dobro e Recompensa em Dobro custam 500 Ambrosias cada.',
      ] },
      { tipo: 'equilibrio', texto: 'O deus do dia e o Progresso em Dobro agora multiplicam todas as provas do Panteão.', imagem: '/events/olimpo-ambrosia.webp', abrir: 'eventos', detalhe: [
        'Também valem para os Ápices, títulos de Hades e sequências de Deméter e Hermes.',
        'Quando os dois valem na mesma competição, o resultado é 3×.',
      ] },
      { tipo: 'equilibrio', texto: 'Os adversários ficaram mais fortes em todos os níveis.', imagem: '/objects/trofeu.webp', detalhe: [
        'O bônus dos bots na final agora vai de +20% no Bronze a +60% no Imortal.',
        'Quanto mais alto o nível, mais o bônus cresce ao longo da competição.',
        'A mudança também vale nas competições em andamento.',
      ] },
      { tipo: 'novo', texto: 'Agora dá para trocar os jogadores de lugar durante o draft.', imagem: '/objects/opt-draft.webp', detalhe: [
        'No PC, arraste um jogador sobre outro no campo.',
        'No celular, segure um jogador e toque no outro.',
        'Também dá para levar um jogador para uma posição vazia.',
        'Vale na sua vez e enquanto espera, no solo e no online.',
      ] },
      { tipo: 'novo', texto: 'A partida ganhou 36 jogadas novas.', imagem: '/objects/apito.webp', detalhe: [
        'Faltas de trivela, contornando a barreira e cobradas rápido.',
        'Escanteios na marca do pênalti e em balão no segundo pau.',
        'Pênaltis com corrida longa ou curta.',
        'Cruzamentos no primeiro pau, em balão e levantados da linha de fundo.',
        'Passe de curva, finta de corpo, cobertura e chute de ângulo fechado.',
        'Contra-ataques, meia-volta, passe de trivela e mais lances de sorte.',
      ] },
    ],
  },
  {
    id: '2026-11-23-caracteristicas', data: '2026-11-23', titulo: 'Novas características',
    commit: '0562a6e', destaque: true, publicadaEm: '2026-11-28T15:30:00-03:00', itens: [
      {
        tipo: 'novo', texto: 'Mini-evento O Herói da Final: a Única do Sosa, melhor da partida na final da Libertadores.', abrir: 'mini-eventos', imagem: '/players/unico/sosa_libertadores.webp',
        detalhe: [
          'Vai de 28 de novembro a 4 de dezembro.',
          'Seja campeão 4 vezes no Imortal sofrendo no máximo 3 gols em cada competição.',
          'Ao completar, você ganha a Única do Sosa.',
        ],
      },
      {
        tipo: 'novo', texto: 'Escolher Única agora deixa você escolher qualquer Única da sua coleção.', abrir: 'loja', imagem: '/shop/uniqueChoice.webp',
        detalhe: [
          'Custa 900 créditos, para qualquer Única.',
          'A lista mostra todas as Únicas que você tem e que ainda não estão no elenco.',
          'Com muitas Únicas, use a busca e o filtro por posição.',
          'Não existe mais a oferta de 4 cartas nem o botão de renovar.',
        ],
      },
      { tipo: 'novo', texto: 'Repetidor e Embaixador reforçam o time pela escalação.', imagem: '/traits/sintonia.webp', abrir: 'guia-caracteristicas', detalhe: [
        'Repetidor dá +1 em todos os atributos ao time por titular com a característica mais comum, exceto Repetidor. Vários Repetidores somam.',
        'Embaixador dá +2 ao time por titular da mesma raridade. Cada raridade conta uma vez, e raridades diferentes somam.',
        'Repetidor é ensinado nas filosofias Posse e Verticalidade. Embaixador, em Formação e Dinastia Vencedora, no lugar do Humilde.',
        'Faz-Tudo saiu do draft e do Turbinar. Cartas antigas mantêm a característica.',
      ] },
      { tipo: 'novo', texto: 'O Panteão do Olimpo chega com doze deuses, doze provas e as Únicas de Maradona e Mbappé.', imagem: '/events/olimpo-ambrosia.webp', abrir: 'eventos', detalhe: [
        'Cada deus conta uma parte do seu jogo nas competições do Lendário e do Imortal, como gols de fora da área, vitórias de virada ou títulos sofrendo poucos gols.',
        'Cada deus tem Oferenda, Bênção e Ápice, e as provas são bem difíceis. Oferenda e Bênção valem selo e Ambrosia. O Ápice é um feito de uma só competição, só vale no Imortal e rende Ambrosia e prêmios por Domínios. O amuleto Progresso em Dobro dobra as somas das provas, mas não o Ápice.',
        'Os selos destravam prêmios pelo caminho e, com 24 selos, a Única de Maradona. Na Loja, a Ambrosia compra os nomes Raio e Ambrosia (com textura própria), capas de perfil, dois gramados e amuletos, e no banner você tenta a Única de Mbappé. Ambrosia também vem de cada competição (15, mais 1 a cada 3 gols e 25 no título) e do presente do dia, que paga 25 a mais na primeira competição de cada dia.',
        'Todos os deuses estão abertos desde o começo. Prometeu, o último, abre depois de 8 Oferendas. O evento termina junto do passe, em 1 de janeiro.',
        'Você pode escolher um deus patrono na tela dele. A escolha é definitiva: a Oferenda e a Bênção desse deus pedem 30% menos, as provas dele pagam o dobro de Ambrosia e a foto desse deus entra nas suas fotos de perfil, na aba Evento.',
        'Pelos selos você ganha o estilo de nome Mármore, a moldura Coração do Olimpo em quatro acabamentos (a última é animada), a moldura Os Doze do Olimpo com os 12 deuses em anel, a capa Mosaico do Olimpo, as reações Marombado (Minotauro) e Olhar de pedra (Medusa) e a abertura Titanomaquia, a tela de gol Trovão do Olimpo e o gramado Ágora. As Únicas de Mbappé e Maradona têm molduras próprias do ★2 ao ★5, vendidas num conjunto único na Loja do evento (1.000 Ambrosia). Os Domínios (Ápices) também dão prêmios: a capa Trono dos Deuses com 4, o nome Panteão com 8 e a moldura Coroa Solar do Olimpo, animada, com 12. Os prêmios têm uma aba própria com a arte de cada um e o próximo em destaque, e o card do evento na Início ganhou moldura própria.',
      ] },
      { tipo: 'novo', texto: 'O sorteio dos playoffs e das oitavas agora acontece em tela cheia, como na Champions.', imagem: '/objects/urna-sorteio.webp', detalhe: [
        'Os playoffs são sorteados no fim da fase de liga, em quatro faixas: 9º e 10º contra 23º e 24º, 11º e 12º contra 21º e 22º, 13º e 14º contra 19º e 20º, 15º e 16º contra 17º e 18º. Cada cabeça de chave pega um adversário da sua faixa.',
        'As oitavas também são sorteadas, depois do fim dos playoffs. Cada par de cabeças (1º e 2º, 3º e 4º, 5º e 6º, 7º e 8º) enfrenta os vencedores de uma faixa, e o sorteio decide quem pega quem. Até lá o Chaveamento mostra as oitavas como "A definir".',
        'Toque na tela para ver o próximo sorteio, ou use Pular sorteio para ir direto ao resultado.',
        'No Modo Personalizado com 17 a 23 classificados há um sorteio único dos playoffs. Eliminatória direta e 16 classificados seguem sem sorteio.',
      ] },
      { tipo: 'novo', texto: 'Gigantes da Bota traz quatro skins de Confronto dos grandes clubes da Itália.', imagem: '/clash/napoli-wall.webp', abrir: 'mini-eventos', detalhe: [
        'A partir de 28 de novembro, veja uma prévia em tela cheia e escolha Juventus, Milan, Inter ou Napoli.',
        'Vença 10 competições no Lendário ou acima com o escudo escolhido para liberar a skin do clube.',
        'A escolha é definitiva. A skin conquistada fica no Inventário, em Cosméticos → Aberturas.',
      ] },
      { tipo: 'correcao', texto: 'Quando um evento principal acaba, o saldo que sobrou ainda pode ser gasto na Loja e no Banner dele.', imagem: '/events/gala-prestigio.webp', abrir: 'eventos', detalhe: [
        'Você não ganha mais moeda nem prêmios do evento, mas pode comprar e sortear com o que tinha. O Banner fica parado nas cartas do último dia.',
        'Em Eventos, um seletor com nome, período e tempo restante troca entre o evento atual e os antigos.',
      ] },
    ],
  },
  {
    id: '2026-11-16-premium',
    data: '2026-11-16',
    titulo: 'Abertura da partida, skins e Amuletos',
    commit: 'ab571f1',
    destaque: true,
    imagem: '/clash/novidade-skins.webp',
    itens: [
      {
        tipo: 'novo', texto: 'Toda partida agora abre com um confronto entre os dois times.', imagem: '/clash/novidade-abertura.webp',
        detalhe: [
          'Os escudos se chocam no centro e aparecem o geral, a formação e o técnico de cada lado.',
          'Depois os escudos sobem direto para o placar e a partida começa.',
          'Toque na tela para pular.',
          'Quem usa reduzir movimento no aparelho não vê a abertura, e o treino guiado também não.',
        ],
      },
      {
        tipo: 'novo', texto: 'Seis skins novas para a abertura da partida, uma no passe e cinco em mini-eventos.', imagem: '/clash/novidade-skins.webp', abrir: 'inventario-aberturas',
        detalhe: [
          'A skin Escudos de Valhalla vem no passe da Temporada 1, na trilha Premium, no nível 34.',
          'As outras cinco vêm de mini-eventos de sete dias, um por sábado: Metrópole Neon em 21 de novembro, Coliseu em 28 de novembro, Castelo Sengoku em 5 de dezembro, Templo do Sol em 12 de dezembro e Atlântida em 19 de dezembro.',
          'Equipe no Inventário, na aba Cosméticos, em Aberturas.',
          'Cada lado da abertura usa a skin de quem joga nele.',
        ],
      },
      {
        tipo: 'novo', texto: 'O Progresso em Dobro reúne os antigos amuletos de gols, vitórias e competições.', imagem: '/amuletos/progresso.webp', abrir: 'loja-amuletos',
        id: 'kit-amuletos', resgate: AMULETS.map(amulet => ({ key: amulet.key, quantity: 1 })),
        detalhe: [
          'Nos eventos, mini-eventos e no passe, a competição que cumpre o objetivo conta em dobro. Em "seja campeão 10 vezes", cada título vale 2. Missões de variedade, como jogar em dias diferentes, não dobram.',
          'São dois espaços iguais e dois amuletos iguais somam, então dois dão x3.',
          'Aplique no Inventário, antes de começar a competição. Vale para a próxima que você terminar, no solo ou no online.',
          'Compre na Loja e na loja do evento principal. Resgate aqui um kit com 1 de cada e veja os itens recebidos na janela de recompensa.',
          'Os amuletos antigos foram convertidos automaticamente, incluindo os aplicados e o estoque.',
          'O Progresso em Dobro custa 800 moedas da conta e não muda Prestígio, estatísticas, ranking nem conquistas.',
        ],
      },
      {
        tipo: 'novo', texto: 'Mais de 80 cartas novas, com lendas e craques em clubes que ainda não tinham, e Iniesta, Henry e Buffon agora são imortais.', imagem: '/players/regular/spain/la-liga/barcelona/iniesta_barcelona.webp', abrir: 'album-catalogo',
        detalhe: [
          'Iniesta, Henry e Buffon ganharam o retrato em preto e branco e nota 94.',
          'Zlatan na Inter de 2008/09 e Carlos Alberto Torres no Santos chegam como imortais, com Dudek, Jorge Campos e Makaay como lendários.',
          'Entram também Zlatan e Henry no Barcelona, Beckham no Galaxy, Suárez no Ajax, Griezmann na Real Sociedad, Falcao e James no Porto, Mata no Valencia e muitos outros.',
        ],
      },
      {
        tipo: 'novo', texto: 'Modo Personalizado: monte suas regras, salve como modelo e jogue só por diversão, no solo e no online.', imagem: '/objects/paleta.webp',
        detalhe: [
          'Na Início, o botão Personalizado fica ao lado do Multiplayer. Com as regras prontas, jogue solo ou crie uma sala, com tudo valendo nos dois, inclusive o Álbum e o elenco sorteado.',
          'Dá para mudar o formato, os créditos, as cartas que podem aparecer, quais características especiais valem, o draft, quantas reservas o time começa e quantas o banco aceita, as formações, as táticas, os escudos do time, os técnicos, o técnico Prime, a filosofia de jogo deles (ligar ou desligar e quantos pontos rende cada partida e cada vitória), as lesões, os projetos (onde cada um começa e até onde vai), os palpites, o preço da loja, a venda de reservas, a prorrogação do mata-mata e os bots, ou começar de um modelo pronto.',
          'O pool pode ser limitado a países e a clubes, ou ao seu Álbum no solo. O draft pode oferecer só craques, só azarões, um país ou um clube sorteado a cada escolha (só entram os liberados no pool) ou ter um teto para a soma das notas. No país sorteado, um tambor de bandeiras mostra o país de cada escolha. Também dá para escolher as cartas direto do seu Álbum, posição por posição, com as de segunda posição marcadas e um filtro para elas.',
          'Os bots podem evoluir de quatro jeitos: sempre na força do início, só apertando no mata-mata, na curva do jogo ou ficando fortes cedo. Eles também podem ter características especiais, só as que um bot aproveita e que combinam com a posição. Elas deixam os bots bem mais fortes, então o editor avisa quando a conta pesa demais.',
          'São 14 modelos prontos, em três grupos, e o botão Sortear monta regras ao acaso, mexendo em todas as seções (só o Álbum fica de fora). Nas listas de características, países, clubes, formações e técnicos, você escolhe quantos itens entram e sorteia num tambor, e os marcados sobem para o topo. Salve até 20 modelos, duplique e mande um link das regras para um amigo, que cola no topo da lista.',
          'A competição personalizada não vale ranking, conquistas, eventos nem recompensas. Ela fica na aba Personalizadas do Histórico, com as regras completas de cada uma.',
        ],
      },
      {
        tipo: 'novo', texto: 'Quem vence a final ganha uma faixa de campeão no card, no chaveamento e na ficha do confronto.', imagem: '/objects/trofeu.webp',
      },
      {
        tipo: 'equilibrio', texto: 'Zagueiros, laterais e goleiro ganham nota mais alta quando o time não sofre gols.', imagem: '/objects/jogadores.webp',
        detalhe: ['Numa goleada sem gols sofridos, a defesa e o goleiro passam de 7.', 'Quem não teve ação não perde nota por isso.', 'Defensores só perdem nota por gols sofridos quando o time perde.'],
      },
      {
        tipo: 'novo', texto: 'Dois mini-eventos de uma semana: Noites de Neon e O Grande Dinamarquês, com a Única do Schmeichel Valhalla.', abrir: 'mini-eventos', imagem: '/players/unico/schmeichel_valhalla.webp',
        detalhe: [
          'Noites de Neon vai de 18 a 24 de novembro. Vença 20 competições no Imortal e leve moldura, capa, estilo de nome e a Única do Messi no Inter Miami.',
          'O Grande Dinamarquês vai de 23 a 29 de novembro. Seja campeão 6 vezes no Imortal com o Manchester United, sendo 2 delas sofrendo no máximo 6 gols na competição.',
          'Ao completar, você ganha a Única do Schmeichel Valhalla.',
        ],
      },
      {
        tipo: 'novo', texto: 'No Álbum, agora dá para favoritar e trancar cartas.', imagem: '/objects/favoritar-trancar.webp', abrir: 'album',
        detalhe: [
          'Para ligar ou desligar, abra a carta, ou toque nos ícones no fim de cada linha de Repetidas.',
          'Em Minhas cartas, a estrela e o cadeado só aparecem nas cartas marcadas.',
          'Em Minhas cartas, o filtro Tipo ganhou as opções Favoritas e Trancadas.',
          'Uma carta trancada não tem as repetidas vendidas, nem no lote, e não entra nas trocas com amigos.',
          'Você ainda pode aplicar as repetidas de uma carta trancada para subir o nível dela.',
          'Em Repetidas, o filtro Progresso também mostra as trancadas.',
        ],
      },
      {
        tipo: 'novo', texto: 'O Como jogar virou o Guia, com a partida de treino e uma consulta de tudo do jogo.', imagem: '/objects/comojogar.webp', abrir: 'guia',
        detalhe: [
          'A partida de treino continua no topo e o texto longo do guia saiu.',
          'A Consulta mostra o que cada técnico dá ao time, com e sem Prime, e a formação preferida dele.',
          'Cada filosofia mostra o técnico, as nove características da árvore e o que faz cada nó.',
          'Cada característica especial mostra o que faz e em quais filosofias e técnicos ela aparece.',
          'Os dados vêm das regras do jogo e se atualizam sozinhos.',
        ],
      },
      {
        tipo: 'correcao', texto: 'No draft online, as cartas e as posições que faltam aparecem do ponto de vista de quem escolheu.', imagem: '/objects/cartas.webp',
        detalhe: [
          'A carta mostra o nível do Álbum e o overall de quem a escolheu, não os seus.',
          'O overall do histórico de escolhas agora é o mesmo que a carta mostra no campo.',
          'Visão e Compostura da carta em mãos também levam o bônus do Álbum.',
          'Enquanto espera sua vez, você vê a última escolha como uma carta completa.',
          'As posições que faltam são sempre as do seu time.',
          'A contagem de escolhas até a sua vez segue a ordem em cobra do draft.',
        ],
      },
      {
        tipo: 'novo', texto: 'A partida ao vivo ganhou lesões em campo e movimentos mais naturais nos desarmes, interceptações e rebotes.', imagem: '/objects/apito.webp',
        detalhe: [
          'Nas lesões, o jogador cai, o jogo para e ele fica no chão até o fim do lance.',
          'Desarmes, interceptações e rebotes têm movimentos novos, e a narração acompanha no tempo certo.',
        ],
      },
      {
        tipo: 'correcao', texto: 'As molduras de nível do Álbum ganharam espaço no draft e aparecem nas opções e na revelação dos pacotes.', imagem: '/objects/pacote.webp',
      },
      {
        tipo: 'correcao', texto: 'A música da competição agora toca ao abrir o Modo Personalizado.', imagem: '/objects/paleta.webp',
      },
      {
        tipo: 'equilibrio', texto: 'Desenfreado, Paciente e Minimalista tiveram os bônus ajustados.', imagem: '/traits/desenfreado.webp', abrir: 'guia-caracteristicas',
        detalhe: [
          'Desenfreado: sem o nó Sem Freio, +1 em todos os atributos a cada 4 pontos de química geral acima de 100. Com o nó, a cada 3.',
          'Desenfreado: o bônus é aplicado uma vez, mesmo com mais de um titular.',
          'Paciente: cada titularidade com bônus dá +6 em todos os atributos e +8 de química geral. Maturação faz o bônus começar na 8ª titularidade.',
          'Minimalista: +1 em todos os atributos por vaga vazia no banco. Com Menos é Mais, o total é +2 por vaga.',
        ],
      },
      {
        tipo: 'novo', texto: 'Convites e cartões do lobby online mostram o perfil completo dos jogadores.', imagem: '/objects/trofeu.webp', abrir: 'amigos',
        detalhe: ['Aparecem a foto com a moldura equipada e o fundo de perfil.'],
      },
      {
        tipo: 'correcao', texto: 'Resultados já jogados ficam salvos se uma competição online for interrompida.', imagem: '/objects/historico.webp',
        detalhe: [
          'Isso vale se a sala for reiniciada ou encerrada pelo anfitrião, ou se for removida depois que todos desconectarem.',
          'As estatísticas pessoais e das cartas ficam no histórico parcial e nos dados do perfil.',
          'Para quem ainda disputava a competição, a campanha não dá pontos de ranking, avanço no passe, recompensas da campanha nem recordes oficiais.',
          'Quem já foi eliminado também mantém os recordes individuais da própria campanha, mesmo se o torneio continuar para os outros.',
          'Ao voltar do resumo, uma janela indica quando as recompensas da competição estão sendo carregadas.',
        ],
      },
      {
        tipo: 'novo', texto: 'Na aposta, atalhos de 25%, 50% e máximo para escolher o valor.', imagem: '/objects/trofeu.webp',
      },
      {
        tipo: 'equilibrio', texto: 'Os adversários ficaram um pouco mais fortes em todas as dificuldades.', imagem: '/objects/trofeu.webp',
        detalhe: ['A força dos bots nas partidas aumentou 5%, do início até a final.', 'A mudança também vale nas competições em andamento.'],
      },
      {
        tipo: 'equilibrio', texto: 'As metas mais altas das conquistas ficaram mais exigentes.', imagem: '/objects/trofeu.webp', abrir: 'conquistas',
        detalhe: [
          'Nas metas de desempenho, cada medalha conta partidas da dificuldade dela ou acima. Imortal conta só partidas no Imortal.',
          'Sem Medo agora chega a 350 competições difíceis. Desafio Imortal pede 100 competições concluídas no Imortal.',
          'Na carreira, os últimos marcos incluem 300 competições, 3.000 partidas, 2.000 vitórias e 10.000 gols.',
          'Explorador só conta uma dificuldade depois que você conclui uma competição nela.',
          'Horas em Campo vai de 10 horas no Bronze a 150 no Imortal. Sequência de Vitórias chega a 15 partidas, sem exigir 17 vitórias seguidas.',
          'Níveis já conquistados continuam valendo.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'Os pacotes do Álbum ficaram mais difíceis de tirar cartas raras.', imagem: '/objects/pacote.webp', abrir: 'loja',
        detalhe: [
          'Todas as raridades podem sair em qualquer pacote. Cada figurinha é sorteada separadamente e nenhuma raridade é garantida.',
          'Bronze: 80% bronze, 18% prata, 1,5% ouro, 0,3% lendária, 0,1% imortal e 0,1% única.',
          'Prata: 45% bronze, 46,5% prata, 8% ouro, 0,3% lendária, 0,1% imortal e 0,1% única.',
          'Ouro: 15% bronze, 45% prata, 35% ouro, 4,5% lendária, 0,4% imortal e 0,1% única.',
          'Lendário: 5% bronze, 10% prata, 60% ouro, 22% lendária, 2,5% imortal e 0,5% única.',
          'Imortal: 2% bronze, 5% prata, 43% ouro, 42% lendária, 7,5% imortal e 0,5% única.',
        ],
      },
      {
        tipo: 'novo', texto: 'Início, draft e outras telas ganharam um layout próprio para o PC.', imagem: '/objects/pc.webp',
        detalhe: [
          'Em telas largas, a partir de 1280 px, o Início tem o palco no centro e os destinos nas laterais, com uma tecla de atalho em cada placa.',
          'O draft mostra as 6 cartas de uma vez e o seu time numa coluna ao lado. As teclas 1 a 6 escolhem a carta, e a mesma tecla de novo (ou Enter) confirma. Esc devolve.',
          'Álbum, loja, eventos, conquistas, social e a tela de entrar na conta também foram reorganizados para aproveitar a largura.',
          'As telas de gol Salão de Valhalla e Fiorde dos Corvos ganharam a versão larga, com o cenário inteiro, e a prévia delas no PC mostra essa versão.',
          'No celular, nada mudou.',
          'Nas Minhas cartas do Álbum, a ficha da carta abre no anel de setores, com os detalhes à direita. No celular, a ficha continua como já era.',
        ],
      },
      {
        tipo: 'novo', texto: 'A trilha Premium do passe ganha missões extras.', imagem: '/objects/missoes.webp', abrir: 'temporada-missoes',
        detalhe: [
          'Quem tem a trilha Premium ganha 2 missões diárias e 1 semanal a mais, com a etiqueta Premium e o mesmo XP das outras.',
          'Se você comprar a trilha no meio da temporada, o XP das missões extras dos dias e semanas que já passaram também conta.',
        ],
      },
      {
        tipo: 'novo', texto: 'Ao começar uma competição, dá para jogar com o último time e ir direto ao draft.', imagem: '/objects/clube.webp',
        detalhe: [
          'Na tela de nome e escudo aparece uma faixa com o seu último time, com escudo, técnico e formação.',
          'Toque em Jogar para começar o draft na hora, ou no lápis para ajustar antes.',
          'O Modo Personalizado lembra o último time dele separado, sem mexer no do jogo normal.',
          'Se as regras do modelo não liberam mais o técnico ou a formação, a faixa não aparece.',
        ],
      },
    ],
  },
  {
    id: '2026-11-09-valhalla',
    data: '2026-11-09',
    titulo: 'Temporada 1: Valhalla',
    // Último commit incluído: b6a0a99 (2026-11-15). Os commits de 2026-11-16 pertencem à versão seguinte.
    commit: 'b6a0a99',
    destaque: true,
    imagem: '/seasons/season-1-v2.webp',
    itens: [
      {
        tipo: 'novo', texto: 'Três características especiais novas: Paciente, Encostado e Minimalista.', imagem: '/traits/paciente.webp', abrir: 'guia-caracteristicas',
        detalhe: [
          'Paciente: as 10 primeiras partidas como titular não dão nada. A partir da 11ª, cada titularidade soma +8 em todos os atributos da carta e +10 de química geral.',
          'Encostado: ganha +3 em todos os atributos por partida que passa no banco. O bônus fica quando ele vira titular.',
          'Minimalista: como titular, recebe +2 em todos os atributos por vaga vazia no banco.',
          'As três aparecem no Turbinar, no draft e nas missões, e cada uma tem um Princípio na Filosofia dos técnicos.',
        ],
      },
      {
        tipo: 'novo', texto: 'Começa a Temporada 1, Valhalla, no dia 15 de novembro.', imagem: '/seasons/season-1-v2.webp', abrir: 'temporada',
        detalhe: [
          'A temporada vai de 15 de novembro até o fim do ano, cerca de 45 dias.',
          'A Temporada 0 fecha no dia 15, e não mais no dia 17.',
          'Daqui para a frente cada temporada tem cerca de 45 dias e o próprio tema, com logotipo, arte e prêmios.',
          'No fim, o Top 10 do ranking é premiado. O campeão ganha a Única Haaland Valhalla, o Top 2 ganha a capa Portal de Valhalla e o Top 3 ganha a moldura Valhalla.',
        ],
      },
      {
        tipo: 'novo', texto: 'Passe da temporada com trilha gratuita e trilha Premium.', imagem: '/objects/passe.webp', abrir: 'temporada',
        detalhe: [
          'São 40 níveis, mais 6 níveis extras mais difíceis. Cada nível pede 125 de XP.',
          'A trilha gratuita dá 6 pacotes, 3 envelopes e 6 cosméticos.',
          'A trilha Premium custa 3.000 moedas da conta e dá 13 cosméticos, 5 pacotes e 5 envelopes. Os melhores prêmios ficam no fim, e a moldura Valquíria está no nível 46.',
          'Nível sem prêmio específico paga 30 moedas.',
          'Os cosméticos do passe nunca voltam para a loja.',
        ],
      },
      {
        tipo: 'novo', texto: 'Missões diárias e semanais da temporada enchem o passe.', imagem: '/objects/missoes.webp', abrir: 'temporada-missoes',
        detalhe: [
          'Cada missão diária dá 30 de XP e cada missão semanal dá 150 de XP.',
          'O XP do passe vem só das missões. Os pontos do ranking não dão XP.',
          'Partidas no solo e no online contam do mesmo jeito.',
        ],
      },
      {
        tipo: 'novo', texto: 'Cosméticos de Valhalla, só no passe e nos prêmios do ranking.', imagem: '/profile-covers/valhalla-salao.webp', abrir: 'temporada',
        detalhe: [
          'Molduras de avatar: Valhalla, Corvos de Valhalla, Valquíria, Muralha de Escudos e Yggdrasil. Cada moldura já traz o seu fundo.',
          'Capas de perfil: Portal de Valhalla, Salão de Valhalla, Aurora de Valhalla, Fiorde de Valhalla e Yggdrasil.',
          'Estilos de nome: Valhalla Bronze, Runa, Prata, Ouro, Gelo e Imortal, com fontes nórdicas.',
          'Um gramado Valhalla, na trilha Premium do passe.',
          'Duas telas de gol, Salão de Valhalla e Fiorde dos Corvos, e duas reações, Skål e Mau agouro.',
          'Dá para ver cada um em tela cheia antes de resgatar.',
        ],
      },
      {
        tipo: 'novo', texto: 'Haaland Valhalla, Única exclusiva de quem fechar a temporada em primeiro.', imagem: '/players/unico/haaland_valhalla.webp',
        detalhe: [
          'Carta Única com overall 99, atacante do Manchester City, com arte e moldura de Valhalla.',
          'Só o campeão do ranking da Temporada 1 recebe. Ela não sai em pacote, banner nem loja.',
        ],
      },
      {
        tipo: 'novo', texto: 'A recompensa diária agora tem sequência de dias seguidos.', imagem: '/objects/presente.webp',
        detalhe: [
          'O pacote de cada dia da semana continua o mesmo: bronze, bronze, prata, prata, ouro, ouro e lendário no domingo.',
          'O que muda é a quantidade. Na 1ª semana da sequência você ganha 1 de cada, na 2ª e na 3ª ganha 2 de cada, e da 4ª em diante ganha 3 de cada, sem voltar atrás enquanto não falhar.',
          'A cada 7 dias seguidos você ganha uma folga e guarda até 2. Cada folga cobre um dia perdido.',
          'Se faltarem mais dias do que você tem de folgas, a sequência cai uma semana e as folgas ficam guardadas. Seu recorde nunca zera.',
          'Todo mundo começa a sequência do zero.',
        ],
      },
      {
        tipo: 'novo', texto: 'Os pacotes das conquistas agora são resgatados na tela de Conquistas.', imagem: '/objects/medalha.webp', abrir: 'conquistas-premios',
        detalhe: [
          'Cada nível de uma conquista continua dando um pacote do mesmo nível, de Bronze a Imortal.',
          'O pacote não aparece mais no aviso depois da partida. Ele fica esperando na aba Prêmios da tela de Conquistas até você resgatar.',
          'Cada prêmio mostra de qual conquista veio, o nível, a meta cumprida e a data. Dá para resgatar um por um ou todos de uma vez.',
          'Níveis que você já tinha alcançado e ainda não receberam o pacote aparecem lá, prontos para resgatar.',
          'A lista tem filtros por Para resgatar ou Resgatados e por nível do pacote, e mostra 8 prêmios por página.',
        ],
      },
      {
        tipo: 'novo', texto: 'As Únicas do Banner 2 agora também saem nos pacotes do Álbum.', imagem: '/objects/cartas.webp', abrir: 'album',
        detalhe: [
          'As 19 Únicas do Banner 2 e as 12 Únicas gerais formam um grupo só, com 31 cartas.',
          'Esse grupo sai no Banner 2 e nos pacotes e envelopes do Álbum, e as cartas contam como figurinhas do Álbum.',
          'Nos pacotes, a chance de Única é de 0,1% no Ouro, 0,5% no Lendário e 1% no Imortal.',
          'O Banner 2 continua garantindo uma Única até o 40º sorteio.',
        ],
      },
      {
        tipo: 'novo', texto: 'Nova aba Cosméticos no Inventário, com tudo o que você tem para personalizar.', imagem: '/objects/bau.webp', abrir: 'inventario-cosmeticos',
        detalhe: [
          'Perfil reúne fotos, jogadores, escudos, molduras, capas e estilos de nome. Competição reúne gramados, reações e telas de gol.',
          'Tocar num item mostra a prévia e como você o conseguiu.',
          'Gramado, reações e tela de gol agora se equipam ali. A etapa Cosméticos que aparecia ao montar a competição saiu.',
          'O que está equipado vale na competição solo e no online.',
        ],
      },
      {
        tipo: 'novo', texto: 'Reações na partida online: 8 personagens para provocar ou comemorar com o adversário.', imagem: '/reactions/comemorando.webp', abrir: 'inventario-reacoes',
        detalhe: [
          'Aparecem só contra outro jogador conectado. Quem assiste não vê.',
          'A reação sai num balão ao lado do seu time no placar e some em poucos segundos.',
          'Dá para mandar 3 seguidas, depois uma a cada 2 segundos. Uma barrinha mostra a espera.',
          'Você escolhe as 8 da bandeja no Inventário. Skål e Mau agouro são prêmios do passe e entram na sua coleção.',
          'Uma reação que chega durante a tela de gol se perde.',
        ],
      },
      {
        tipo: 'novo', texto: 'Telas de gol novas: Salão de Valhalla e Fiorde dos Corvos.', imagem: '/objects/telao-gol.webp', abrir: 'inventario-telas-gol',
        detalhe: [
          'A tela traz as mesmas informações da padrão e muda só o visual.',
          'Vale para os gols do seu time. O gol sofrido segue com a tela padrão.',
          'O adversário e quem assiste veem a tela de quem marcou.',
          'Os dois estão no passe da Temporada 1 e se equipam no Inventário.',
        ],
      },
      {
        tipo: 'novo', texto: 'Mais de mil cartas novas no catálogo, com ligas, clubes e épocas que faltavam.', imagem: '/objects/jogadores.webp', abrir: 'album-catalogo',
        detalhe: [
          'Foram 1.021 cartas, que entram nos pacotes, no draft e no Álbum.',
          'Há mais lendárias e imortais, mais ligas e versões de jogadores em clubes e épocas que ainda não existiam.',
          'O Álbum ganhou páginas para os novos clubes. Um clube precisa de 10 cartas para ter página própria.',
        ],
      },
      {
        tipo: 'novo', texto: 'Guia Como jogar com 17 capítulos e partida de treino guiada.', imagem: '/objects/comojogar.webp',
        detalhe: [
          'O guia explica o jogo na ordem em que você o vive e pode ser lido a qualquer hora.',
          'Capítulos que mudam ganham a etiqueta Atualizado.',
          'A partida de treino é uma competição pequena, com 63 passos que apontam cada botão. Nada dela vai para a sua conta.',
        ],
      },
      {
        tipo: 'novo', texto: 'A faixa da temporada no Início mostra os seus pontos.', imagem: '/objects/podio.webp', abrir: 'temporada',
        detalhe: [
          'Os pontos aparecem na faixa, junto da posição no ranking.',
          'Tocar na faixa abre a tela da Temporada.',
        ],
      },
      {
        tipo: 'novo', texto: 'Visual novo do jogo, com botões, placas e ícones em forma de objeto.', imagem: '/objects/paleta.webp',
        detalhe: [
          'Botões, placas e cabeçalhos ganharam cantos chanfrados e cores chapadas, sem brilho.',
          'Os lugares e itens do jogo agora têm um ícone-objeto: troféu, baú, cartas, estádio, pódio, loja, missões e presente.',
          'O visual vale no Início e nas telas da conta, com ou sem conta.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'Os pacotes da loja da conta ficaram mais baratos.', imagem: '/objects/loja.webp', abrir: 'loja',
        detalhe: [
          'Bronze custa 50 moedas, Prata 100, Ouro 180, Lendário 260 e Imortal 400.',
          'Quanto mais raro o pacote, maior o desconto.',
          'Na loja, a aba antes chamada Aparência agora é Cosméticos.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'Conexões, Doutrinas e Assinaturas da Filosofia de Jogo ficaram mais fortes.', imagem: '/shop/coach.webp',
        detalhe: [
          'Uma Conexão agora vale mais que um Princípio e uma Doutrina vale mais que qualquer Conexão da mesma filosofia.',
          'Esses nós valem pela escalação no apito inicial: titulares, reservas, raridade e posição. Gols e lances da partida não mudam mais o bônus.',
          'Cada nó só conta as características que a própria filosofia ensina.',
          'Os nós continuam nos mesmos lugares e as suas árvores seguem valendo.',
          'Paciente, Encostado e Minimalista ganharam um Princípio cada.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'O Pacote Único virou Escolher Única, na loja da competição.', imagem: '/shop/uniqueChoice.webp',
        detalhe: [
          'Antes, o Pacote Único sorteava uma entre 4 Únicas por 750. Agora você escolhe 1 de até 4 Únicas por 850.',
          'A oferta só traz as Únicas que já estão na sua coleção. Sem nenhuma, a loja avisa como ganhar.',
          'A oferta muda a cada rodada e a carta contratada entra no banco.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'As chances dos pacotes do Álbum foram ajustadas.', imagem: '/objects/pacote.webp', abrir: 'loja',
        detalhe: [
          'O pacote cheio deixou de garantir uma carta de raridade mínima, as chances valem para cada carta.',
          'Bronze: 72% bronze, 24% prata e 4% ouro.',
          'Prata: 38% bronze, 48% prata, 13% ouro e 1% lendária.',
          'Ouro: 8% bronze, 40% prata, 43% ouro, 8% lendária, 0,9% imortal e 0,1% única.',
          'Lendário: 10% prata, 61% ouro, 25% lendária, 3,5% imortal e 0,5% única.',
          'Imortal: 40% ouro, 48% lendária, 11% imortal e 1% única.',
        ],
      },
      {
        tipo: 'novo', texto: 'Na loja da competição, o pacote de jogador tem o botão "Adicionar e abrir outro".', imagem: '/shop/playerPacks.webp',
        detalhe: [
          'Depois da revelação, o botão guarda a carta no banco e já abre outro pacote da mesma raridade.',
          'Ele só aparece se você tem créditos para o pacote e ainda há uma carta nova na oferta da rodada.',
          'Continua dando para só adicionar ao banco e voltar para a lista de pacotes.',
        ],
      },
      {
        tipo: 'equilibrio', texto: 'Frágil e Mentor ficaram melhores na Filosofia de Jogo.', imagem: '/traits/mentor.webp',
        detalhe: [
          'Volta por Cima: o Frágil lesionado na partida perde 15% dos atributos, e não mais 20%.',
          'Escola de Talentos: o Mentor agora conta vitória, empate e derrota, e não só vitória e empate.',
        ],
      },
      {
        tipo: 'correcao', texto: 'Os detalhes de uma partida passada mostram os titulares que jogaram.', imagem: '/objects/historico.webp',
        detalhe: [
          'Antes, se você vendesse uma carta depois da partida, ela sumia da escalação nos detalhes.',
          'Agora a escalação aparece como foi a campo, mesmo com a carta vendida.',
        ],
      },
    ],
  },
];
