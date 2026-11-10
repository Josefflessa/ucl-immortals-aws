# Vistoria dos modais da competição

Mapa de tudo o que abre por cima da tela durante a competição (draft, liga, mata-mata, partida, clube, loja e mercado), feito em 2026-11-09 a partir do código. Foi a base da padronização visual, aplicada em 2026-11-09: o estado final está na seção 0 e o padrão em `docs/design/DESIGN_SYSTEM.md` (Diálogos). As seções 1 a 4 guardam a vistoria original, como estava antes.

Como gerar de novo: `grep -rln "GameModal\|ConfirmDialog" client/src --include=*.tsx` e conferir cada arquivo abaixo.

## 0. Estado final (2026-11-09)

Os 38 modais usam o mesmo sistema: `GameModal` ou `ConfirmDialog`, com `ModalTitle` no cabeçalho e `ModalActions` no rodapé. Prévia de tudo em `#modais`. No celular a regra é só o tamanho: `sm` é cartão central, os outros são folha de baixo.

| # | Modal | Tipo | Tamanho | Tom | Celular | Ações |
|---|---|---|---|---|---|---|
| 1 | Créditos da partida | resultado | sm | success | cartão | Continuar |
| 2 | Resolução de missão | resultado obrigatório | md | success (neutral se só expirou) | folha | Continuar |
| 3 | Recrutamento | decisão obrigatória | wide | brand | folha | Pular, Sortear de novo |
| 4 | Contratação emergencial | decisão | wide | warning | folha | Cancelar |
| 5 | Escalação inválida | aviso | sm | danger | cartão | Entendi. Ganhou título e mostra os avisos de `LineupBanners.tsx` |
| 6 | Detalhes da partida | consulta | wide | neutral | folha | X |
| 7 | Bilhete de aposta | formulário | wide | neutral | folha | Remover aposta, Cancelar, Apostar ou Salvar aposta |
| 8 | Convite de troca | decisão obrigatória | md | info | folha | Recusar, Aceitar |
| 9 | Negociação de troca | fluxo | wide | info | folha | Sair, Marcar pronto |
| 10 | Detalhe do confronto | consulta | md | neutral | folha | X |
| 11 | Formação, Tática, Treinador | formulário | wide | neutral | folha | X |
| 12 | Ficha do jogador | consulta | xl no Clube, wide no Relatório | neutral | folha | Fechar. Uma casca só: `PlayerSheetModal.tsx` |
| 13 | Carta ampliada | consulta empilhada | md | neutral | cartão | X. Dentro do `PlayerSheetModal` |
| 14 | Fisioterapia | confirmação empilhada | sm | info | cartão | Cancelar, Tratar com o custo |
| 15 | Trocar de posição, Colocar no time | confirmação | sm | neutral | cartão | Cancelar, Confirmar |
| 16 | Prévia da formação | consulta | wide | neutral | folha | X |
| 17 | Química do time | consulta | wide | neutral | folha | X. Conteúdo refeito em 2026-11-10: abas fixas ao rolar (Geral, Titulares, Conexões, Regras), uma linha por titular que abre os vínculos, conexões agrupadas por clube, nação e país (`groupChemistryPairs`), cores próprias das características especiais na origem da química geral |
| 18 | Evolução Prime | decisão | md | brand | folha | Cancelar, Evoluir com o custo |
| 19 | Filosofia | fluxo | xl | neutral | folha | Resetar com o custo, Fechar |
| 20 | Resetar a filosofia | `ConfirmDialog` | sm | danger | cartão | Cancelar, Resetar com o custo |
| 21 | Centro de treinamento | fluxo | wide | neutral | folha | X |
| 22 | Níveis do projeto | consulta | md | neutral | folha | X |
| 23 | Evoluir projeto | `ConfirmDialog` com descrição rica | sm | brand | cartão | Cancelar, Evoluir com o custo |
| 24 | Trocar treinador, Caça-Talentos, Pacotes | fluxo | wide | neutral | folha | Voltar e a ação com o custo |
| 25 | Turbinar, Remover característica | fluxo | wide | neutral | folha | Voltar e a ação, depois Continuar |
| 26 | Vender, Comprar, Anunciar | formulário | wide | neutral | folha | Cancelar e a ação com o valor |
| 27 | Abertura de pacote | foco total | full, `bare` | — | tela cheia | X e Esc enquanto o pacote está fechado |
| 28 | Remover missão | `ConfirmDialog` | sm | danger | cartão | Cancelar, Remover com o custo |
| 29 | Time de um rival | consulta | md | neutral | folha | X |
| 30 | Escolha do escudo | formulário | md | neutral | folha | X |
| 31 | Recompensas da dificuldade | consulta | md | neutral | folha | X |
| 32 | Personalizar formato | formulário | md | neutral | folha | Confirmar |
| 33 a 36 | Sair da competição | `ConfirmDialog` | sm | danger (transferir: brand) | cartão | Cancelar e o verbo |
| 37 | Escalação na partida | consulta | md | brand (seu time), info (adversário) | folha | X |
| 38 | Química e ficha no Relatório | reusa 12 e 17 | | | | |

O sorteio de cartas (`BannerGachaReveal`) também usa a casca em `full` e `bare`: foco preso, Esc pula a carga e depois fecha, camada `--ui-z-takeover`.

O que saiu: os quatro padrões de rodapé (`ShopActions`, grade própria, botão colado nas bordas, `<button>` cru), as sobrescritas com `!` do `MatchSimPage` e do painel de tática, os `max-w-*` e alturas em `vh` soltos, os `fixed inset-0 z-[60]` da Loja, o CSS próprio do cabeçalho e do rodapé da Filosofia, e a ficha e a carta ampliada duplicadas.

Fora da competição, o que mudou por tabela: todo `GameModal` que não é `sm` nem `full` virou folha de baixo no celular (conta, álbum, loja e social incluídos), todo `ConfirmDialog` ganhou ícone do tom e botões de 44px, `fullscreen` virou `size="full"` (perfil e álbum), `size="default"` virou `md`, e os rodapés de troca do Social usam `ModalActions` no lugar de `ShopActions`.

## 1. Como os modais eram feitos (antes)

Há **duas cascas** e **dois tipos de overlay solto**:

| Casca | Onde | Observação |
|---|---|---|
| `GameModal` (`design-system/patterns.tsx`, Radix Dialog) | quase tudo | cabeçalho com título e X, corpo rolável, rodapé opcional. Tamanhos `default` e `wide`, `fullscreen`, `stacked`, `dismissible={false}`. |
| `ConfirmDialog` (`design-system/patterns.tsx`, Radix AlertDialog) | confirmações curtas | sem X, título e descrição, dois botões. Visual de `ui-modal`, mas outra estrutura. |
| Overlay solto `fixed inset-0 z-[60]` | abertura de pacote na Loja (`ShopTab.tsx`), revelação de gacha (`BannerGachaReveal`), `App.tsx` (legado) | não usa `GameModal`, usa número solto de camada em vez de `--ui-z-modal`. |
| Camada dentro da partida (`absolute inset-0 z-50`) | `GoalCelebration` | é parte da cena da partida, não um modal. Fora do escopo da padronização. |

Fatos do shell (`tokens.css`): o fundo escuro é `rgba(4,7,14,.9)`, o cartão tem borda dourada fina, raio grande, cabeçalho com fundo `surface-2`, e o **título é sempre MAIÚSCULO, em fonte display e dourado** (`.ui-modal__title`). No celular o modal é um cartão centralizado com 16px de margem, não uma folha de baixo para cima. Camadas: `--ui-z-modal` 50 e `--ui-z-modal-stacked` 60.

## 2. Lista de modais da competição

Legenda de tamanho: D = default, W = wide, FS = tela cheia. "Fecha" diz como se fecha: X/Esc/fora (padrão) ou "só botão" (`dismissible={false}`).

### 2.1 Pós-partida e decisões da rodada (`pages/league/HubModals.tsx`, fila única)

| # | Modal | Arquivo | Quando abre | Tam. | Fecha | Observações |
|---|---|---|---|---|---|---|
| 1 | Créditos da partida | `components/game/MatchCreditsModal.tsx` | depois de jogar a rodada | D `max-w-md` | X/Esc/fora | borda verde, número gigante, botão "Continuar" colado nas bordas (`rounded-none border-0`). |
| 2 | Resolução de missão | `MissionResolutionModal.tsx` | depois dos créditos, se uma missão terminou | D `max-w-lg` | só botão | título com ícone em quadradinho próprio. |
| 3 | Centro de recrutamento / reforço | `HubModals.tsx` (inline, `RecruitmentOfferCards`) | depois do resto da fila | W `max-h-95vh` | só botão | título com quadradinho dourado e rótulo pequeno em cima. É a pick mais importante e a que mais difere. |
| 4 | Contratação de emergência | `EmergencyReplacementModal.tsx` | ao jogar com titular indisponível sem reserva | W `max-h-95vh` | X/Esc/fora | quadradinho âmbar, parecido com o do 3, mas com valores diferentes. |
| 5 | Escalação inválida | `HubModals.tsx` (inline) | ao tentar jogar com banco acima do limite ou indisponível | D `max-w-sm` | X/Esc/fora | **sem título**, borda vermelha, conteúdo centralizado, botão "Entendi" colado nas bordas. Mesmo assunto do aviso de Desfalques da tela (`LineupBanners.tsx`). |
| 6 | Detalhes da partida | `MatchDetailsModal.tsx` | tocar numa partida jogada | W `max-h-92vh` | X/Esc/fora | `stacked={false}` redundante. Abre da Rodada, Confrontos, Histórico e Chaveamento. |
| 7 | Bilhete de aposta | `BetSlipModal.tsx` | "Apostar" em qualquer partida | W `max-w-3xl max-h-92dvh` | X/Esc/fora | título com ícone inline, rodapé em grade própria. |
| 8 | Convite de troca (online) | `TradeInviteModal.tsx` | outro jogador convida | D | só botão | rodapé com `ShopActions`. |
| 9 | Negociação de troca (online) | `TradeNegotiationModal.tsx` | troca em andamento | W `max-h-90vh` | X (sai da sala) | faixa fixa de saldo (`ShopTop`). |

### 2.2 Chaveamento e mata-mata

| # | Modal | Arquivo | Quando abre | Tam. | Fecha | Observações |
|---|---|---|---|---|---|---|
| 10 | Detalhe do confronto | `BracketTab.tsx` (`openTie`) | tocar num confronto da árvore | D | X/Esc/fora | título em span próprio, subtítulo com estado. Usa as linhas do `TieCard`. |

### 2.3 Time e clube (aba Clube e Revisão do elenco, `SquadEditor.tsx` e vizinhos)

| # | Modal | Arquivo | Tam. | Fecha | Observações |
|---|---|---|---|---|---|
| 11 | Formação / Tática / Treinador | `SquadEditor.tsx` L720 | W | X/Esc/fora | um só modal, o título muda. Subtítulo explicativo. |
| 12 | Ficha do jogador | `SquadEditor.tsx` L758 (e `PlayerDetailsModal.tsx`) | W `lg:w-1180` | X/Esc/fora | **duas implementações** da mesma ficha (Clube e Relatório). Título "FICHA DO JOGADOR" com nome no subtítulo. |
| 13 | Carta ampliada (zoom) | `SquadEditor.tsx` L1268 e `PlayerDetailsModal.tsx` L112 | D, empilhado | X/Esc/fora | duplicado nos dois lugares. |
| 14 | Fisioterapia (confirmar) | `SquadEditor.tsx` L1233 | D, empilhado | X/Esc/fora | **rodapé com `<button>` cru e estilo inline**, fora do design system. |
| 15 | Confirmar troca / entrada no time | `SquadEditor.tsx` L1283 | D | X/Esc/fora | título com quadradinho de ícone 40px. |
| 16 | Prévia da formação | `FormationPreviewModal.tsx` | W | X/Esc/fora | título = nome da formação. |
| 17 | Química do time | `TeamChemistryModal.tsx` | W | X/Esc/fora | título em span próprio (fonte e cor definidas ali), subtítulo. Também aberto no Relatório. |
| 18 | Evolução Prime do treinador | `CoachPrimeModal.tsx` | D | X/Esc/fora | título em bloco próprio. |
| 19 | Filosofia (árvore) | `CoachMasteryTree.tsx` | W `coach-mastery-modal` | X/Esc/fora | classe e CSS próprios, pontos no centro do cabeçalho. |
| 20 | Resetar a filosofia | `CoachMasteryTree.tsx` L280 | confirmação | — | `ConfirmDialog`. |
| 21 | Centro de treinamento | `ClubProjectsTab.tsx` L311 | W | X/Esc/fora | ícone inline no título, subtítulo longo. |
| 22 | Níveis do projeto | `ClubProjectsTab.tsx` L400 | D | X/Esc/fora | título com `ProjectArt` e estatísticas. |
| 23 | Evoluir projeto | `ClubProjectsTab.tsx` L511 | confirmação | — | `ConfirmDialog` com descrição rica (nível atual → próximo, benefício, custo). |

### 2.4 Loja, Mercado e Missões

| # | Modal | Arquivo | Tam. | Fecha | Observações |
|---|---|---|---|---|---|
| 24 | Trocar treinador / Caça-Talentos / Pacotes | `ShopItemFlows.tsx` (`Modal`) | W `max-h-90vh` | X/Esc/fora | casca própria que embrulha o `GameModal`, com `stickyTop` e `footer` por fluxo. |
| 25 | Turbinar carta / Remover característica | `VariantShopFlows.tsx` | W | X/Esc/fora | dois `GameModal`, cerimônia animada. |
| 26 | Vender / Comprar / Anunciar jogador | `MarketDealModal.tsx` | W `max-h-90vh` | X/Esc/fora | `ShopTop` + `ShopActions`. |
| 27 | Abertura de pacote | `ShopTab.tsx` → `UniquePackOpening` | tela cheia | — | **overlay solto `fixed inset-0 z-[60]`, fora do `GameModal`.** |
| 28 | Remover missão | `MissionsTab.tsx` L328 | confirmação | — | `ConfirmDialog` com custo. |

### 2.5 Draft e preparação da competição

| # | Modal | Arquivo | Tam. | Fecha | Observações |
|---|---|---|---|---|---|
| 29 | Time de um rival (Mesa, online) | `draft/DraftTable.tsx` L134 | D | X/Esc/fora | título = "Time de X". |
| 30 | Escolha do escudo | `crest/CrestPicker.tsx` | D | X/Esc/fora | `stickyTop` + subtítulo. |
| 31 | Recompensas da dificuldade | `difficulty/DifficultyRewardsModal.tsx` | D | X/Esc/fora | título "Recompensas · Nível". |
| 32 | Personalizar formato | `TournamentFormatPage.tsx` L397 | D | X/Esc/fora | rodapé e subtítulo próprios. |

### 2.6 Sair da competição (`CompetitionExitControl.tsx`)

| # | Modal | Tipo | Observações |
|---|---|---|---|
| 33 | Voltar ao menu? | `ConfirmDialog` | texto muda se a campanha é solo ou online. |
| 34 | Ação de saída (encerrar sala, sair, etc.) | `ConfirmDialog` | título dinâmico por `confirmAction`. |
| 35 | Transferir anfitrião? | `ConfirmDialog` (intent) | |
| 36 | Remover jogador? | `ConfirmDialog` (intent) | |

### 2.7 Durante a partida e relatórios

| # | Modal | Arquivo | Observações |
|---|---|---|---|
| 37 | Escalação do time (meu/adversário) | `MatchSimPage.tsx` L1509 | **usa `!bg`, `!border`, `!rounded` (importantes) para sobrescrever o shell**, título como `h3` com cor própria. O mais "hackeado" da lista. |
| 38 | Química e ficha no Relatório | `ReportPage.tsx` (reusa 12/17) | mesmos modais, outra tela. |

Total: **38 modais**, 7 deles confirmações (`ConfirmDialog`: 20, 23, 28 e 33 a 36) e 2 grupos de overlay solto (27 e os de gacha).

## 3. Inconsistências encontradas

**Cabeçalho**
1. O CSS força título em maiúsculas e dourado, mas **cada modal faz o seu**: texto simples (Detalhes da partida), ícone inline (Bilhete, Treinamento), quadradinho de ícone em três tamanhos e cores diferentes (recrutamento dourado 36px, emergência âmbar 36px, troca 40px, missão 36px), span com fonte e cor próprias (Química, Chaveamento), `h3` com cor por contexto (escalação na partida).
2. Subtítulo: ora explica a tela ("Escolha o esquema e veja como ele muda..."), ora mostra o estado, ora não existe. Vários são texto de apoio longo.
3. O **modal 5 não tem título** e mesmo assim mostra o X; o assunto é o mesmo do aviso de Desfalques (já padronizado).

**Corpo e tamanho**
4. Tamanhos: `default`, `wide` e **sobrescritas soltas**: `max-w-sm`, `max-w-md`, `max-w-lg`, `max-w-3xl`, `lg:w-[min(100%,1180px)]`. Alturas máximas em `vh` (90, 92, 95) e `dvh` (92), mistura que dá resultado diferente no celular.
5. Paddings do corpo mudam: `px-3 py-4 sm:px-6`, `px-5 pt-5 pb-5 sm:px-7`, padrão do shell.

**Rodapé e ações**
6. Quatro padrões de rodapé: botão único colado nas bordas (`rounded-none border-0`: modais 1 e 5), `ShopActions` (loja, mercado, troca), grade própria (bilhete), e `<button>` cru com estilo inline (Fisioterapia).
7. Rótulos de ação diferentes para a mesma ideia: Continuar, Entendi, Concluir, Voltar, Cancelar, Confirmar escolha. Falta regra de verbo.
8. `ConfirmDialog` e `GameModal` não combinam: o primeiro não tem X nem rodapé do shell, mas o visual é o mesmo. Confirmações ricas (Evoluir projeto) acabam num `ConfirmDialog` com descrição complexa.

**Comportamento**
9. `dismissible={false}` só em recrutamento, missão e convite de troca. Mas o "Escalação inválida" é um aviso obrigatório que fecha por fora. Sem regra escrita de quando um modal pode ser fechado fora.
10. Fila pós-partida (créditos → missão → recrutamento) é de um lugar só (`HubModals`), bom, mas cada item tem entrada e saída diferentes.
11. Modais duplicados: ficha do jogador (SquadEditor e PlayerDetailsModal), carta ampliada (os dois), química (Clube e Relatório, esse reaproveita o mesmo componente).

**Fora do sistema**
12. Overlays soltos (pacote da Loja e gacha) com número de camada fixo `z-[60]`, sem foco preso nem Esc do Radix.
13. `MatchSimPage` sobrescreve o shell com importantes (`!bg`, `!border`, `!rounded`).
14. Cores de acento do modal (`border-[var(--ui-success)]`, `--ui-danger`, indigo) escolhidas modal a modal, sem noção de "tom do modal" (sucesso, perigo, informação, neutro).

**Celular**
15. No celular todos são cartão centralizado de 16px de margem. Nenhum usa folha de baixo para cima (padrão mais natural de jogo mobile para decisões rápidas), e os modais altos (ficha do jogador, bilhete) disputam altura com o teclado e a barra do navegador.

## 4. Sugestão de padrão (para a próxima conversa decidir)

Não é decisão tomada, só ponto de partida:

- **Tipos de modal, com regra de uso:** (a) *Informativo/resultado* (créditos, missão, detalhes da partida), (b) *Decisão obrigatória* (recrutamento, emergência, convite), (c) *Formulário/fluxo* (loja, mercado, aposta, treinamento), (d) *Confirmação curta* (todos os `ConfirmDialog`), (e) *Foco total* (pacote, zoom de carta).
- **Cabeçalho único:** um componente `ModalTitle` com ícone opcional num único quadradinho de tamanho fixo, título em sentença maiúscula (já forçada pelo CSS), subtítulo só quando traz estado, nunca texto de ajuda.
- **Tom por intenção:** `neutral`, `success`, `danger`, `info`, `brand` controlando borda, ícone e botão primário, em vez de classes soltas.
- **Rodapé único:** `ModalActions` com a ação principal à direita (ou largura total no celular), secundária à esquerda, e regra de verbos (Confirmar, Cancelar, Fechar, Continuar).
- **Tamanhos fechados:** `sm` (aviso/confirmação), `md` (padrão), `wide` (fluxo), `full`. Sem `max-w-*` solto. Alturas só em `dvh`.
- **Celular:** decidir se os de decisão viram folha de baixo, mantendo cartão central para os de resultado.
- **Absorver o que está fora:** pacote e gacha com a mesma casca (modo `full`) e as camadas por token; `ConfirmDialog` ganhar `description` rico e ícone de tom; unificar a ficha do jogador.

## 5. Arquivos de referência

`client/src/design-system/patterns.tsx` (`GameModal`, `ConfirmDialog`), `client/src/design-system/tokens.css` (`.ui-modal*`, camadas), `client/src/pages/league/HubModals.tsx` (fila da competição), `client/src/components/game/ShopFlowParts.tsx` (`ShopTop`, `ShopActions`, `ShopBill`), `docs/design/DESIGN_SYSTEM.md` (seção de modais).
