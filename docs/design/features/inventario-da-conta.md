# Feature: Inventário da conta e Álbum em 3 abas
**Data**: 2026-10-31 · **Tamanho**: M/G · **Status**: implementado; moedas de eventos principais são exibidas a partir das carteiras de campanha

## Aba Cosméticos (2026-11-15)
- `client/src/components/inventory/CosmeticsInventory.tsx`, terceira aba do Inventário (`InventorySection` `cosmetics`). Dados de `GET /api/account/appearance` (molduras, capas, estilos de nome, telas de gol, gramados), do Álbum (gramado equipado, fotos de jogador nível 5 e escudos de página completa) e da conta (reações).
- **Navegação:** seletor segmentado Perfil e Competição e, abaixo, as abas dos tipos da seção, sem texto no meio.
- **Perfil** (Fotos com Personagens, Jogadores e Escudos, Molduras, Capas, Nomes): tocar abre o detalhe com a prévia, **Como foi obtido** e "Equipar no perfil", que abre o Personalizar (`AppearanceEditor`, prop `initialCategory`) já na categoria do item. Equipar continua só no perfil.
- **Competição** (Gramados, Reações, Telas de gol): equipa aqui. Gramado em `equip-pitch`, tela de gol em `PATCH /api/account/profile` (`goalSkinKey`), reações em grade como os outros tipos: a bandeja "Na partida" (8 vagas, com o aviso "Só em partidas entre jogadores") e, ao tocar numa reação, o modal com a origem e as vagas para colocá-la (`reactionKeys`, as duas trocam se já estiver na bandeja). Só entra o que a conta tem. A competição solo e online usa o que está equipado (ver `gramados-e-eventos-de-gramado.md`). A etapa Cosméticos do setup foi removida.
- **Origem:** função pura `cosmeticInfo(kind, key)` e `avatarOrigin(key)` em `shared/game/cosmeticOrigin.ts` (teste ao lado). Ordem: nível e trilha do passe (`SEASON_PASSES`), página de clube do Álbum, Top da temporada (`SEASON_THEMES`), evento (`GAME_EVENTS`), loja do evento principal (`MAIN_EVENTS`), preço da loja, nota de prêmio do catálogo e, sem nada disso, "Prêmio".
- A aba **Gol** do Personalizar foi removida. `GET /api/account/appearance` continua devolvendo `goalSkins` para esta aba.

## Implementação (fonte atual: o código)
- **Itens:** `shared/game/inventory.ts` (`inventoryItem`, `INVENTORY_ITEMS`, `isOpenableItem`); moedas de eventos principais aparecem como saldo virtual derivado da carteira do evento, sem cópia em `user_inventory`; pacotes e envelopes
  continuam definidos pelo Álbum. Os outros itens são genéricos (moeda, material, consumível, de qualquer origem):
  uma entrada em `INVENTORY_ITEMS`, com `source` e, se houver, `validUntil`.
- **Dados:** migração `0042_account_inventory.sql`:
  - `inventory_grants (user_id, ref)`: concessão única por referência (`event:<id>`);
  - `user_inventory_seen (seen_at, quantities)`: a última visita ao Inventário e quantos de cada item a conta tinha.
    Novidade = item com quantidade maior que a da última visita (aparência não conta). A linha é
    criada no primeiro carregamento do Álbum, com o que a conta já tinha (nada antigo vira novidade).
  - **Sem trigger em `user_inventory`:** o D1 soma as escritas de trigger em `meta.changes`, e a compra e as
    concessões conferem esse número (a primeira versão, com ledger por trigger, quebrou a compra de pacotes).
    Há teste que garante isso.
- **Servidor:** `server/inventory.ts` (`grantItemsOnceStatements`, `loadInventoryNews`, `markInventorySeen`);
  `GET /api/account/inventory`, `POST /api/account/inventory/seen` (`{ at }` = momento em que a tela carregou),
  `GET /api/account/appearance` (o que a conta possui para o perfil) e
  `inventoryNewCount` na resposta de `/api/account/album`. Eventos aceitam `rewardItems` (`GameEvent`), concedidos
  uma vez em `syncEventRewards`. Testes em `server/album.test.ts` ("Inventário da conta").
- **Cliente:** `client/src/pages/InventoryPage.tsx` (abas Pacotes · Itens) e `components/inventory/PackInventory.tsx`.
  Na aba Itens, cada item aparece em um card compacto com somente ícone e quantidade; tocar nele abre nome, descrição, origem e validade em uma ficha. Moedas de campanha usam o nome curto configurado para a moeda (por exemplo, “Prestígio”).
  `AccountTabBar` tem 5 itens por tela (no celular, só ícones, com o Início em destaque no centro) e navegação padrão
  (`useAccountNavigation`); fase `inventory` + ação `OPEN_INVENTORY { section }`. **No celular o Inventário saiu da
  tab bar** (o Álbum ocupa o lugar, decisão de 2026-11-08) e abre pelo botão "Inventário" da home (`HomeMobile`), com o
  mesmo contador de novidades. No desktop continua aba.
- **Abertura de pacotes e envelopes:** `components/album/AlbumPackOpening.tsx` mostra uma espera neutra enquanto o servidor sorteia; só depois da resposta começa a carga colorida pela raridade. O preview desse intervalo está em `#gacha` no modo de desenvolvimento.
- **Perfil (a aparência fica aqui, decisão do usuário em 2026-10-31):** "Personalizar" abre
  `components/account/AppearanceEditor.tsx`: prévia ao vivo do perfil, categorias Foto · Moldura · Capa · Nome
  (a tela de gol e o gramado se equipam na aba Cosméticos do Inventário), só itens possuídos, tudo salvo junto. No modal, a prévia e as categorias ficam fixas no topo (`stickyTop`)
  e Desfazer/Salvar no rodapé. O editor de nome troca só o nome. Peças visuais comuns em
  `components/account/ProfileLook.tsx`.
- **Cosméticos aprovados para a Loja:** molduras Louros da Glória, Safira Art Déco, Horizonte Âmbar,
  Pérola das Marés e Cristal de Inverno (300 moedas cada); fundos Arena ao crepúsculo e Gruta de ametista
  (250 cada); fontes Assinatura e Vibrante (200 cada). A fonte de catálogo e os assets ficam em
  `shared/game/events.ts`, `shared/profileCovers.ts`, `shared/game/nameStyles.ts` e `client/public/`.
- **Álbum:** `AlbumCollection` com Minhas cartas (`AlbumMyCards`: Todas / Repetidas, esta em `AlbumSpareCards`),
  Páginas (`AlbumBook`) e Catálogo. `AlbumInventory.tsx` foi removido.

### Diferenças em relação ao plano abaixo
- Em vez de ledger, a última visita guarda as quantidades; a idempotência por referência ficou em
  `inventory_grants`. As cinco origens de pacote não precisaram ser reescritas.
- "Guardar" no aviso de recompensa só fecha o aviso; o item fica marcado e o badge do Inventário avisa. Navegar
  para o Inventário ali interromperia o fim da campanha.
- A Loja mantém "Equipar"/"Usar em casa" nos itens já comprados, como atalho logo após a compra (decisão do
  usuário, 2026-10-31). O lugar completo de equipar é o Personalizar do perfil.
- A aparência chegou a ficar numa aba do Inventário; o usuário preferiu mantê-la no perfil (2026-10-31).
- A aba Itens não é "de evento": serve para qualquer item que não seja pacote.

## Resumo da recomendação
1. **Não criar outra tabela de inventário.** `user_inventory(user_id, item_key, quantity)` (0018) já é genérica
   e já recebe pacotes e envelopes de cinco origens. O que falta é: um **registro de tipos de item** em
   `shared/`, uma **função única de concessão** no servidor e um **livro-razão** (ledger) que permita conceder
   quantidades de forma idempotente. O inventário passa a ser "da conta", não "do álbum".
2. **Não mover a aparência para `user_inventory`.** Cosméticos são posse binária com "equipado" em `profiles`.
   Unifique na **leitura** (um endpoint e uma tela), não no armazenamento.
3. **A moeda principal continua em `user_album.coins`.** Moedas de evento e materiais entram no inventário
   como itens empilháveis.
4. **Álbum com 3 abas:** Minhas cartas (com repetidas, aplicar e vender), Páginas e Catálogo. Pacotes e
   envelopes saem do Álbum e vão para o Inventário da conta.

## Estado atual (verificado no código em 2026-10-31)

| O quê | Onde fica | Como entra | Idempotência |
|---|---|---|---|
| Pacotes/envelopes (`pack:<tier>`, `envelope:<tier>`) | `user_inventory` (0018) | campanha (`server/album.ts` `addItemsStatements`), loja (`buyPack`), conquistas, só no resgate manual (`claimAchievementRewards` em `server/achievements.ts`), temporada (`server/seasons.ts`), semanal (`account-api.ts` ~2100) | ledger por origem: `album_competition_grants`, `user_achievement_pack_rewards`, `season_rewards.claimed_at`, `user_weekly_pack_claims`; a compra não tem recibo |
| Repetidas | `user_stickers.spare` (cópias aplicadas em `copies`) | abertura de pacote, banner | — |
| Moeda única ("pontos"/"moedas") | `user_album.coins` | trigger da 0024 sobre `album_competition_grants.coins_awarded`, venda de repetidas, temporada | ledgers acima; a compra é débito condicional sem recibo |
| Pity dos banners | colunas `daily_banner_pity`, `banner_2_pity`, `banner_3_pity` (+ lock) em `user_album` | compra no banner | lock token por coluna |
| Molduras / capas / estilos / gramados / fundos / escudos de seleção / técnicos / Únicas de evento | uma tabela por tipo: `user_frames`, `user_covers`, `user_name_styles`, `user_pitches`, `user_avatar_backgrounds`, `user_event_crests`, `user_event_coaches`, `user_event_cards` | loja (`buyAvatarFrame`, `buyProfileCover`, `buyNameStyle`, `buyPitchSkin`: quatro cópias quase iguais), evento (`syncEventRewards`), clube completo do álbum, temporada | PK `(user_id, chave)` + `INSERT OR IGNORE` |
| Avatares | sem tabela; derivados (figurinha ★5, página de clube completa) | regra em `isProfileAvatarUnlocked` | — |
| Equipados | colunas em `profiles`; gramado em `user_album.pitch_key` | `PATCH /api/account/profile`; `POST /album/equip-pitch` | — |

**Leitura da posse dividida:** `GET /api/account/events` devolve frames, fundos, capas, estilos, escudos,
cartas e técnicos; `GET /api/account/album` devolve moedas, inventário, capas e gramados.

**Eventos** só concedem desbloqueios binários (campos opcionais em `GameEvent`, `shared/game/events.ts`). O
progresso é derivado do histórico de competições e não fica salvo. Não há tabela de resgate: a idempotência
vem da PK de cada tabela de posse. Por isso, **hoje não dá para um evento conceder quantidade** (pacote,
moeda de evento, material): um segundo `sync` concederia de novo.

### Defeitos encontrados no levantamento (fora do escopo, corrigir à parte)
- Fundos de avatar `eventOnly` **nunca são concedidos**: `backgroundsUnlocked` é declarado e nunca preenchido,
  e não há `INSERT INTO user_avatar_backgrounds` no código (`server/events.ts:195`).
- Gramado ganho em evento não chega ao cliente: `accountEvents` não repassa `pitchesUnlocked` (`account-api.ts:1971`).
- `favoriteCrestId` é salvo sem validar posse (`account-api.ts:709`); na sala online, escudos de seleção são
  validados só contra o catálogo (`server/handlers.ts` `VALID_CREST_IDS`).
- A coluna de origem não tem padrão (`event_id` / `source`; covers grava `'event'`, e não o id do evento).

## O que faz sentido e o que faltou na ideia
- **Faz sentido:** separar "coisas da conta" do Álbum e simplificar o Álbum em torno das cartas.
- **Não precisa:** criar outro inventário nem migrar pacotes. A chave e a tabela continuam as mesmas.
- **Faltou considerar:**
  1. **Idempotência de quantidades.** Este é o ponto central para itens de evento. Sem ledger, um item contável
     concedido por regra derivada (evento ou missão) duplica.
  2. **Validade de moeda/material de evento.** O que acontece no fim do evento: some, converte em moedas ou
     fica guardado? É preciso decidir antes de criar o primeiro item.
  3. **Onde os itens são gastos.** Um inventário só tem valor se houver consumidores (loja de evento, troca de
     materiais, pity). Sem um primeiro consumidor, é só uma vitrine.
  4. **Pity em colunas não escala:** cada banner novo exige migração com recriação de tabela (0040, 0041).
  5. **Descoberta.** Ao tirar os pacotes do Álbum, o aviso "Abrir agora / Guardar" (`AlbumGrantsPrompt`) e o
     contador precisam apontar para o novo lugar.
  6. **Repetidas são cartas, não itens.** Ficam em `user_stickers.spare` e vão para Minhas cartas, como você
     propôs. Não as copie para o inventário.

## Proposta de modelo de dados (plano original; o que foi implementado está em "Implementação", no topo)

### `shared/game/inventory.ts` (novo): registro de tipos
```ts
type InventoryKind = 'pack' | 'envelope' | 'event_currency' | 'material';
interface InventoryItemDef {
  key: string;            // 'pack:gold', 'currency:halloween-2026', 'material:...'
  kind: InventoryKind;
  label: string; icon: string;
  usable?: 'open' | 'spend';   // 'open' = abrir pacote; 'spend' = loja de evento
  eventId?: string; expiresAt?: number; onExpire?: 'remove' | { convertToCoins: number };
}
```
- `AlbumItemKey` continua válido como subconjunto (`pack:*`, `envelope:*`).
- `parseItemKey` passa a ser `inventoryItem(key)`.
- `loadAlbumState` já descarta chaves desconhecidas, então clientes antigos não quebram com itens novos.

### Migração `0042_account_inventory_ledger.sql` (append-only)
```sql
CREATE TABLE IF NOT EXISTS inventory_ledger (
  user_id TEXT NOT NULL,
  ref TEXT NOT NULL,            -- 'event:halloween-2026:goal-3', 'buy:<uuid>', 'season:12', ...
  item_key TEXT NOT NULL,       -- ou 'coins'
  delta INTEGER NOT NULL,       -- + ganho, - gasto
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, ref, item_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_user ON inventory_ledger(user_id, created_at DESC);
```
- Concessão em lote: `INSERT OR IGNORE` no ledger, seguido de upsert em `user_inventory ... WHERE changes() = 1`.
  É o mesmo padrão que achievements, semanal e temporada já usam, agora generalizado.
- **Nenhum dado existente é migrado.** Pacotes e moedas já estão no lugar. Os ledgers antigos continuam
  valendo para as origens antigas, e o novo é usado só por fluxos novos ou reescritos.
- **Opcional, junto ou quando vier o próximo banner:** `user_banner_pity(user_id, banner_id, pity, lock_token,
  lock_until)` com backfill a partir das três colunas. As colunas antigas ficam paradas (não dá para
  apagar coluna com segurança no D1 sem recriar a tabela).

### Servidor
- `server/inventory.ts` (novo): `grantStatements(db, userId, ref, grants)`, `spend(db, userId, ref, key, qty)`
  e `loadInventory`.
- Album, achievements, seasons e semanal passam a chamar esse módulo (refatoração sem mudar comportamento).
- `GameEvent.rewardItems?: { key; quantity }[]`, concedido em `syncEventRewards` com `ref = event:<id>`
  (ou `event:<id>:<objetivo>`). O ledger garante que cada item é concedido uma vez só.
- `GET /api/account/inventory` (novo) devolve itens empilháveis, moedas e posse de aparência, agregando as
  tabelas atuais. `GET /album` e `GET /events` continuam respondendo como hoje, para compatibilidade.
- Abrir pacote continua em `openItems` (rota `/api/account/album/open` mantida ou com alias em `/inventory/open`).

## Fluxos
- **Compra na loja (pacote):** débito condicional em `user_album.coins` + concessão via ledger (`ref = buy:<idempotency key do cliente>`).
  Bônus: o duplo clique deixa de comprar duas vezes. Cosméticos continuam como hoje (a PK já os protege).
- **Recompensa (campanha, conquista, temporada, semanal, evento):** origem → `grantStatements` com `ref` determinística → inventário.
  O aviso de recompensa lista itens de qualquer tipo.
- **Consumo:** pacote → `open` (sorteio no servidor, igual a hoje). Moeda de evento → `spend` na loja do evento.
  Material → receita definida quando existir o primeiro uso.
- **Expiração:** tarefa preguiçosa na leitura (`loadInventory`). Itens com `expiresAt` vencido são removidos ou
  convertidos, com `ref = expire:<key>` no ledger. Não precisa de cron.

## Tela: Inventário da conta (novo)
- Seções: **Para abrir** (pacotes/envelopes, com "Abrir" e "Abrir em lote", reaproveitando a parte de cima de
  `AlbumInventory.tsx`), **Moedas e itens de evento** (com validade) e **Aparência** (o que a conta possui,
  só leitura, com atalho para equipar no perfil).
- Entrada: 5º item da tab bar (ver Decisões), com badge de novidades; atalho na Loja após comprar
  ("Ver no inventário") e no aviso de recompensa.
- Componentes do design system (`Tabs`, `Metric`, `EmptyState`, `QuantityStepper`). Sem tokens novos.

## Álbum em 3 abas
| Aba | Conteúdo | Origem no código |
|---|---|---|
| **Minhas cartas** (padrão) | grade das cartas da conta, com busca, raridade, ordenação, filtro "com repetidas / pode subir / no máximo", seleção em lote para **aplicar** ou **vender**, e ficha da carta (`StickerSheet`) | `OwnedCardsView` (`AlbumBook.tsx`) + metade de repetidas de `AlbumInventory.tsx` |
| **Páginas** | ligas → páginas dos clubes, regionais e Cartas Exclusivas, como hoje | parte "pages" de `AlbumBook.tsx` |
| **Catálogo** | todas as cartas do jogo | `CatalogBrowser` (inalterado) |

- Some o seletor interno "coleção/páginas" do `AlbumBook`, porque vira aba.
- A métrica "Inventário" vira "Repetidas" (cópias disponíveis), com atalho para o filtro.
- Sem conta: só o Catálogo, como hoje.

## Riscos
- **Regressão em concessões já existentes** ao trocar cinco caminhos de INSERT por um módulo: cubra com
  `server/album.test.ts` e os testes de conquistas e temporadas antes de refatorar.
- **Descoberta dos pacotes** fora do Álbum: medir pelo número de pacotes guardados por conta após a mudança.
- **Ledger cresce** (uma linha por concessão): pequeno no D1; não guardar aberturas de pacote linha a linha
  além do necessário.
- **Cliente desatualizado (PWA em cache)** chamando rotas antigas: manter as rotas `/album/*` por um ciclo.

## Decisões do usuário (2026-10-31)
- **Inventário é destino de primeiro nível, como os 4 da tab bar.** O mesmo `AccountTabBar` vira a navegação
  superior no desktop (`xl:`), então um 5º item resolve as duas telas:
  - **Desktop:** INÍCIO · LOJA · INVENTÁRIO · RANKINGS · SOCIAL (antes AMIGOS; ver `social.md`).
  - **Mobile:** 5 colunas, com o Início no centro em destaque (botão elevado/círculo na cor da marca), como na
    referência do usuário: Loja · Inventário · **Início** · Rankings · Social. Loja e Inventário ficam lado a
    lado (comprar → ver). Um novo padrão do design system (item central de destaque na tab bar), documentado
    em `DESIGN_SYSTEM.md`, conferindo toque ≥ 44 px em 360 px de largura.
- **Badge = novidades não vistas.** O número conta itens novos de qualquer tipo (pacotes, envelopes e outros itens;
  aparência não conta) desde a última visita ao Inventário. Ele some ao abrir a tela, e lá dentro cada
  item novo mostra "Novo" (e a aba, uma bolinha) só até você sair daquela aba (decisão de 2026-10-31). Fica no servidor, para sincronizar entre aparelhos:
  `user_inventory_seen(user_id, seen_at)` na migração 0042, e
  `POST /api/account/inventory/seen`. "Novo" = linha de `inventory_ledger` com delta > 0 ou `unlocked_at` das
  tabelas de aparência depois de `seen_at`. A unidade é o item distinto (3 pacotes Ouro novos = 1 linha, com "×3").
  Pacotes guardados antes da mudança não contam como novos.
- **Validade:** por enquanto os itens ficam guardados depois do evento. O registro já tem o campo de
  validade, para a descrição mostrar "Válido até <data>" no futuro. Expiração e conversão ficam para depois.
- **Nesta fase, só a estrutura:** registro, ledger, módulo e tela. Moedas, materiais e consumidores
  reais ficam para quando houver um uso.
- **Aparência (aprovado):** o Inventário é o lugar de equipar foto, moldura, capa, estilo de nome e gramado; o
  perfil só leva até ele. O nome de exibição continua no perfil. **Guardar** no aviso de recompensa: ver as diferenças acima.
- **Pity dos banners:** migrar para `user_banner_pity` só quando vier o próximo banner.

## Perguntas em aberto
1. Primeiro consumidor de moeda ou material de evento (só quando houver o primeiro item real).
2. Escudos de seleção e técnicos de evento também aparecem no Inventário (como coleção, sem equipar)?

## Plano em etapas (etapas 1 a 3 concluídas em 2026-10-31; 4 parcialmente: estrutura de `rewardItems` e validade pronta, sem item real)
1. **Álbum em 3 abas** (só cliente, sem servidor): Minhas cartas + repetidas, Páginas, Catálogo. Pacotes
   continuam acessíveis temporariamente pela tela atual. Testes de componentes e revisão mobile.
2. **`shared/game/inventory.ts` + `server/inventory.ts` + migração 0042**. Refatorar campanha, loja, conquistas,
   temporada e semanal para usar o módulo, sem mudar o comportamento (os testes atuais devem passar sem alteração).
3. **Tela Inventário da conta** + `GET /api/account/inventory`. Mover pacotes/envelopes para lá e apontar
   `AlbumGrantsPrompt` para a nova tela.
4. **`rewardItems` em eventos** + expiração. Primeiro item real junto com o seu consumidor (ex.: loja do próximo evento).
5. (Opcional) `user_banner_pity`; unificar as quatro funções de compra de cosmético em uma função genérica.
6. À parte, já: corrigir os defeitos listados (fundos de evento, aviso do gramado, validação de escudo).

## Primeiro consumível real: os Amuletos (2026-11-21)

Os amuletos de competição (`shared/game/amulets.ts`, chaves `consumable:<id>`) são os primeiros consumíveis de verdade do Inventário. São comprados na Loja da conta (aba Itens, sub-aba Amuletos, moeda da conta), na loja do evento principal (Prestígio) e resgatados nas Novidades. São repetíveis, ficam empilhados e são gastos ao salvar a competição em que renderam. Eles ficam na aba Itens, em uma sub-aba Amuletos ao lado de Outros (`Tabs` sublinhadas, `InventorySection` `amulets` só abre a Itens já nessa sub-aba, o usuário reprovou pílulas e aba de topo), onde são aplicados (painel Aplicados, 2 espaços, `PUT /api/account/amulets`) e ficam na conta (`account.armedAmulets`), sem etapa no setup. Na Home, `AmuletChips` mostra os aplicados e deixa cancelar. Spec: [amuletos-de-competicao.md](amuletos-de-competicao.md).
