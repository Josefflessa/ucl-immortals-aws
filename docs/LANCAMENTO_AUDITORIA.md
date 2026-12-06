# Auditoria de prontidão para o lançamento público

Data da auditoria: 2026-11-21. Escopo: consumo do D1, segurança do servidor, limites e abuso, bots e custo, operação. Nada foi alterado no código nesta etapa, só este relatório.

## 1. Consumo real do D1 (banco `ucl-immortals-prod`)

Fonte: `wrangler d1 info` e `wrangler d1 insights --time-period 30d` (conta logada no wrangler, somente leitura). Os números abaixo são medidos, não estimados.

| Janela | Linhas lidas | Linhas escritas | Observação |
|---|---|---|---|
| Últimas 24 h | 625.268 | 3.882 | 14.591 leituras e 2.531 gravações (consultas) |
| Últimos 7 dias | cerca de 5,6 milhões | cerca de 31 mil | soma das consultas do insights |
| Últimos 30 dias | cerca de 32 milhões | cerca de 220 mil | soma das 300 consultas mais caras de cada ordenação, é um piso muito próximo do total |
| Tamanho do banco | 6,57 MB | | 59 tabelas, região ENAM |

Base atual: 6 contas, 4 ativas nos últimos 7 dias, 3 nas últimas 24 h, 248 linhas em `competition_history`, 946 em `competition_records`. Ou seja, o consumo medido vem de poucas pessoas, em grande parte testes do próprio desenvolvimento.

Ressalva importante sobre os 30 dias: parte dele é de antes do commit `236bfac` (2026-11-05, "otimiza sincronização e uso do D1"). Dois itens que dominavam o mês já não existem no código atual:

- Uma consulta com agregado global de `competition_history` por usuário: 11,1 milhões de linhas lidas em 70.819 execuções (35% das leituras do mês).
- `UPDATE sessions SET last_seen_at` a cada requisição autenticada: 73.940 escritas em 30 dias (cerca de 34% das escritas do mês).

Por isso as últimas 24 h e os 7 dias representam melhor o estado atual.

### Plano e limites vigentes (páginas oficiais da Cloudflare, lidas em 2026-11-21)

Não foi possível confirmar por CLI se a conta está no plano Free ou no Workers Paid (o token do wrangler não expõe a assinatura). **Falta o usuário informar o plano.** Limites vigentes:

| | Free | Paid |
|---|---|---|
| D1 linhas lidas | 5 milhões por dia | 25 bilhões por mês incluídos, depois US$ 0,001 por milhão |
| D1 linhas escritas | 100 mil por dia | 50 milhões por mês incluídos, depois US$ 1,00 por milhão |
| D1 tamanho do banco | 500 MB | 10 GB |
| D1 consultas por invocação | 50 | 1.000 |
| D1 Time Travel | 7 dias | 30 dias |
| Workers requisições | 100 mil por dia (erro 1027 depois) | 10 milhões por mês incluídos, depois US$ 0,30 por milhão |
| Workers CPU por requisição | 10 ms | 30 s por padrão |
| Durable Objects requisições | 100 mil por dia | 1 milhão por mês incluído, depois US$ 0,15 por milhão |
| Durable Objects duração | 13 mil GB-s por dia | 400 mil GB-s por mês incluídos |

Fontes: developers.cloudflare.com/d1/platform/pricing, /d1/platform/limits, /workers/platform/limits, /workers/platform/pricing, /durable-objects/platform/pricing, /d1/reference/time-travel.

No Free, ao passar do limite diário o D1 passa a falhar e o Worker devolve erro 1027 para os visitantes, até a meia-noite UTC. Hoje o uso está em 12,5% do limite diário de leitura e 3,9% do de escrita do Free, com 3 pessoas ativas.

### Principais consumidores no último dia

Leitura (24 h):

| Consulta | Execuções | Linhas por execução | Total | Onde |
|---|---|---|---|---|
| Álbum do usuário (`user_stickers` com `user_event_card_progress`) | 239 | 1.105 | 264.310 | `server/album.ts` |
| Raridade das conquistas (`user_achievements` x `profile_stats`) | 79 | 581 | 45.899 | `server/achievements.ts:442`, cache de 5 min por isolate |
| `SELECT DISTINCT difficulty_id, category FROM competition_records` | 44 | 940 | 41.384 | `server/account-api.ts:1478` e `server/achievements.ts:535` |
| Recordes públicos (`ranked_records`) | 37 | 1.091 | 40.367 | `server/account-api.ts:1126` |
| Ranking de pontos (`totals`) | 175 | 131 | 23.095 | `server/seasons.ts:22` |

Escrita (24 h): salvamento da campanha solo (`solo_campaign_save_chunks` mais `solo_campaign_saves` mais a limpeza) responde por cerca de 1.600 das 3.882 linhas, presença (`account_presence`) por 463, conquistas por 272, estatísticas de carta por 177.

## 2. Linhas por jogador ativo e projeção

Medido nas últimas 24 h com 3 pessoas ativas (média simples, pesada por testes de desenvolvimento): cerca de 210 mil linhas lidas e 1,3 mil escritas por pessoa ativa por dia.

Custo de fundo de uma aba aberta e visível, por hora (polling do cliente, ver item 3): cerca de 120 gravações de presença (`INSERT ... ON CONFLICT` a cada 30 s) mais dezenas de leituras por requisição de amigos, convites e troca. A presença é o gasto de escrita que cresce de forma linear com o número de abas abertas.

Projeção usando a média medida e supondo que cada pessoa ativa se comporta como hoje (cenário pessimista, sem efeito de cache):

| Ativos por dia | Leituras por dia | Escritas por dia | No Free | No Paid (por mês) |
|---|---|---|---|---|
| 100 | 21 milhões | 130 mil | estoura os dois limites diários | 0,6 bilhão de leituras e 3,9 milhões de escritas, dentro do incluído |
| 1.000 | 210 milhões | 1,3 milhão | impossível | 6,3 bilhões e 39 milhões, dentro do incluído (78% das escritas) |
| 10.000 | 2,1 bilhões | 13 milhões | impossível | 63 bilhões (cerca de US$ 38 de excedente) e 390 milhões (cerca de US$ 340 de excedente) |

Leitura da tabela: no Free, o limite de escrita (100 mil por dia) e o de leitura (5 milhões por dia) caem com algumas dezenas de pessoas ativas. No Paid, o D1 não é o gargalo até milhares de ativos, e o custo dominante passa a ser escrita, não leitura. As médias reais de jogadores comuns devem ser menores que as de teste, então trate a tabela como teto até haver dados de gente de fora.

## 3. Onde o custo cresce (código)

Itens detalhados e priorizados na seção de riscos. Resumo do mapa de polling do cliente, todos pausam quando a aba está oculta, exceto onde indicado:

| Local | Intervalo | Endpoint |
|---|---|---|
| `client/src/contexts/AccountContext.tsx:1093` | 30 s | lista de amigos |
| `client/src/pages/account/FriendsSection.tsx:29` | 30 s | lista de amigos (de novo, quando a tela está aberta) |
| `client/src/components/account/AccountHeader.tsx:61` | 30 s | contagens do cabeçalho |
| `client/src/components/account/RoomInvitationPrompt.tsx:66` | 30 s | presença (gravação no D1) |
| `client/src/components/account/RoomInvitationPrompt.tsx:93` | 30 s | convites de sala |
| `client/src/components/social/TradeInvitePrompt.tsx:41` | 30 s | convites de troca |
| `client/src/App.tsx:178` | 60 s | batimento de tempo de jogo |
| `client/src/components/social/FriendChatDialog.tsx:107` | 5 s | chat aberto (não confere aba oculta no `setInterval`) |
| `client/src/components/social/TradeRoom.tsx:148` | 1,5 s | sala de troca aberta |

Há pelo menos 5 chamadas autenticadas a cada 30 s por aba visível, cada uma refazendo a consulta de conta (`ACCOUNT_SELECT` com subconsultas), e a presença grava a cada ciclo.

Correção de precisão: o item de 30 s do `AccountHeader.tsx` lê a lista de amigos e eventos pendentes. A lista de amigos tem deduplicação de 30 s em `AccountContext.tsx:1038`, o que reduz as quatro leituras de amigos a cerca de uma por ciclo. Estimativa de carga: 7 a 9 requisições autenticadas por minuto por pessoa com a aba visível.

## 4. Riscos priorizados

Método: três frentes de leitura de código (segurança e abuso, Durable Objects e operação, custo de D1), com cada afirmação conferida no arquivo. Os itens marcados como "conferir em produção" não puderam ser provados só pelo código.

### Crítico (resolver antes de abrir ao público)

**C1. O resultado de uma competição solo é decidido pelo cliente, e isso forja ranking, moedas, pacotes e prêmio de temporada.**
- Evidência: `server/account-api.ts:911-1110` (`historyCreate`). O servidor aceita `champion` e `finishStage` do corpo (928-936), `report.wins/goals/assists/saves` (959-962) e `records[].value` até 9999 (975-989). As linhas de recorde entram com `verified = 1` fixo (1055). O `sourceKey` é opcional (922) e o índice único só vale quando ele existe (`migrations/0002_account_assets_and_idempotency.sql:11-12`).
- Efeito: cada POST com `champion: true` na dificuldade mais alta cria uma linha em `competition_history`. A sincronização de prêmios (`server/album.ts:309-353`) paga moedas e pacotes por linha, `scoreTotalsSql` (`server/seasons.ts:22-30`) soma os pontos e o Top 10 da temporada recebe prêmio com base nisso. Conquistas e progressão de carta de evento (`server/event-card-progression.ts:13-26`, limite por `campaignId` escolhido pelo cliente) também se forjam.
- Recomendação: o servidor emite um token de campanha único quando a campanha começa, o `historyCreate` exige e consome o token e passa a exigir `source_key` com índice único. Piso de plausibilidade: existir um save solo em fase de relatório. O ideal é recalcular etapa e contadores a partir do save com o motor compartilhado. Adicionar limite de competições por hora por conta e teto realista para `records[].value`. Esta é a maior correção da lista e não é pequena. O usuário decidiu em 2026-11-21 não seguir com esta correção (spec e fase 1 foram escritas e depois removidas). O risco continua aberto e aceito por ora.

**C2. Não existe exclusão de conta, exportação de dados, política de privacidade nem termos (LGPD).**
- Evidência: nenhuma ocorrência de "privacidade", "termos" ou "LGPD" em `client/src`. Não há rota que apague conta em `server/account-api.ts` (os únicos DELETE são save solo `:2272`, push `:1776` e modelos de regra `:2266`).
- O esquema já ajuda: as 57 tabelas de usuário em `migrations/` têm `ON DELETE CASCADE` para `users(id)`. Um `DELETE FROM users WHERE id = ?` apagaria tudo, mais as três tabelas sem dono de usuário (`auth_rate_limits`, `push_dispatches`, `season_finalizations`, esta última é global e deve ficar).
- Dados pessoais guardados: nome de usuário, nome de exibição, bio, URLs de avatar e capa, mensagens de amigos (24 h), endpoints de push. O e-mail é sintético (`usr_x@local.ucl-immortals.invalid`, `account-api.ts:668`), então não há e-mail real. Nenhum IP ou user agent é armazenado, o IP só entra em hash na chave do limite de login (`account-api.ts:611`).
- Recomendação: `DELETE /api/account` com reconfirmação de senha, `GET /api/account/export` em JSON, páginas estáticas `/privacidade` e `/termos` com aviso na tela de cadastro. Texto jurídico precisa ser revisado por quem responde pelo jogo.

**C3. Não há nenhum limite de requisição no HTTP, nem Turnstile.**
- Evidência: a busca por rate, throttle, 429, `cf-connecting-ip`, turnstile e captcha em `server/` só encontra o limite de login (`account-api.ts:611-651` e `693-695`) e 120 eventos por segundo por socket (`server/handlers.ts:810,1925-1940`).
- Sem limite: cadastro (`account-api.ts:653`, cada conta custa um PBKDF2 mais 3 gravações e já recebe moedas e pacotes), pedido de amizade (`1818-1858`, um pedido recusado volta a pendente e dispara push de novo com o nome escolhido pelo atacante), mensagens de amigos (`1919-1955`), trocas (`server/friend-trades.ts`), compras, `/presence`, reserva de sala (`server/cloudflare-worker.ts:1540`) e upgrades de WebSocket de convidado (`1544-1549`).
- Recomendação: binding `ratelimit` do Workers no `wrangler.jsonc`, com chave por IP (`CF-Connecting-IP`) em cadastro, login e reserva de sala e por conta em amizade, chat, troca e compra. Turnstile no cadastro. Valores de partida: cadastro 3 por hora por IP, pedidos de amizade 20 por dia com no máximo 50 pendentes, chat 20 por minuto. Segundo a documentação da Cloudflare, o binding conta por localidade e é aproximado, para limite global estrito o caminho é um Durable Object. As regras de WAF no plano Free são 1 (10 s por IP).

### Alto

**A1. Sem cabeçalhos de segurança nem CSP.** `client/public/_headers` só define cache. O Worker repassa o HTML sem mudar (`server/cloudflare-worker.ts:1551`) e as respostas de API só têm `content-type` e `cache-control` (`server/account-api.ts:181-186`). Faltam `X-Content-Type-Options`, `X-Frame-Options` (ou `frame-ancestors`), `Referrer-Policy`, HSTS e CSP. Correção pequena: bloco `/*` no `_headers` (cobre HTML e assets) mais um invólucro no `fetch` do Worker para a API. A CSP precisa ser testada com os estilos em linha antes de ligar.

**A2. Sala online sem controle e com custo.** `POST /api/realtime/room-code` (`cloudflare-worker.ts:1540`) não exige conta nem limite e fala com um único Durable Object global (`RoomDirectory`, `269-281`). O espaço de códigos é 26^4 = 456.976 (`114,236`). Entradas expiradas nunca são varridas e uma falha em `/release` é engolida (`1514-1518`), deixando o código preso. Quem reservar e abrir WebSockets pode lotar o espaço e derrubar a criação de salas para todos (503). A tela de criação reserva um código a cada visita (`client/src/pages/SetupPage.tsx:34`). Recomendação: limite por IP, exigir conta ou Turnstile para criar sala, `alarm()` no diretório para apagar entradas vencidas e teto de salas por conta.

**A3. WebSocket sem checagem de Origin e sem timeout de socket não identificado.** `cloudflare-worker.ts:596-633`: o `acceptWebSocket` roda antes da autenticação (`610` e `614`), qualquer código de 4 letras instancia um Durable Object, não há teto de sockets por sala e um socket que nunca entra não expira. O cookie é `SameSite=Lax`, então o sequestro entre sites não é prático, é falta de defesa em profundidade e custo. Recomendação: 403 se `Origin` não for o próprio host, 404 quando não há sala nem reserva, fechar sockets que não mandaram `create_room` ou `join_room` em 30 s, teto de uns 16 sockets por sala.

**A4. Endpoints públicos caros e sem cache.** `GET /api/leaderboards/score` (`account-api.ts:1577-1607`) agrega todo o `competition_history` da temporada a cada chamada. `GET /api/records` (`1113-1165`) faz função de janela sobre `competition_records`. `GET /api/users/:u` (`2166-2195`) roda cerca de 7 consultas e refaz o agregado de posição. Todos com `no-store`. É o jeito mais barato de alguém gastar a cota de leitura, e o custo cresce com o total de partidas jogadas. Recomendação: cache de 30 a 60 s na borda (`caches.default`) por URL, ou um total por temporada materializado e atualizado na gravação. Custo esperado depois: uma leitura do Cache por chamada e uma consulta ao D1 por minuto por variação de filtro.

**A5. Sem teto de tamanho de corpo.** `readJson` (`account-api.ts:432-439`) usa `request.json()` sem limite, inclusive em cadastro e login sem conta. Só o save solo usa `readBoundedText` (`449`, limites de 32 MB e 16 MB, `442-443`). O save solo aceita esses tamanhos a cada escrita sem intervalo mínimo. Senha sem teto de tamanho vira CPU de PBKDF2 (`265-268`). Recomendação: `readJson` reaproveitando `readBoundedText` com 64 KB, 256 KB só para histórico e save, senha com no máximo 128 caracteres, intervalo mínimo de uns 5 s entre saves por conta.

**A6. Aviso por push em massa falha em silêncio quando crescer.** `server/scheduled-push.ts:79-107` marca o disparo como feito (`INSERT OR IGNORE` em `push_dispatches`, `97`) e só depois envia com `Promise.allSettled`, uma consulta ao D1 por usuário e até 8 `fetch` por usuário (`push.ts:50-100`). O limite de subrequisições é 50 no Free e 1.000 no Paid por invocação. Passando disso o resto some e o disparo não é refeito. Recomendação: uma consulta com as inscrições, envio em lotes de uns 40 por execução, marcar como concluído só quando acabar (cursor em `push_dispatches`).

**A7. Chat aberto consulta a cada 5 s sem pausar em aba oculta.** `client/src/components/social/FriendChatDialog.tsx:107` chama `POST .../messages/read` (`account-api.ts:1958-1968`), que faz leitura de autenticação, leitura de amizade, um lote de DELETE e UPDATE (escreve mesmo sem novidade) e a leitura das mensagens. São cerca de 5 operações de D1 a cada 5 s, 2 delas gravações, por diálogo aberto, para sempre se a aba for esquecida. Recomendação: pausar com `document.hidden`, aumentar o intervalo quando não há mensagem nova, usar o GET como polling e o `read` só ao abrir ou quando chegar mensagem, e tirar o DELETE do caminho quente (o cron já limpa). Esta é uma correção pequena e segura.

**A8. Recuperação de conta inexistente.** Não há e-mail, redefinição nem verificação (`account-api.ts:652-706`), e o login em outro aparelho derruba o anterior (`createSession`, `423-430`, apaga as outras sessões do usuário). Senha esquecida significa conta perdida. Recomendação: no mínimo avisar isso na tela de cadastro. O melhor é um código de recuperação mostrado uma vez. Decisão de produto, e a sessão única também.

### Médio

- **M1. Login.** A trava é por (IP, usuário) (`account-api.ts:611-614`), sem contador por usuário, então muitos IPs tentam uma conta sem limite. A checagem é leitura seguida de escrita (`616-647`), rajadas paralelas passam. Falhas de usuários que não existem também gravam linha (`698-699`) e `auth_rate_limits` nunca é limpa (o cron em `cloudflare-worker.ts:1553-1561` não toca nela). Usuário inexistente responde sem PBKDF2 (`698`), o tempo revela se o nome existe (o cadastro já revela com `username_taken`, `662`). Correção: segundo contador só por usuário, PBKDF2 de mentira para usuário inexistente, contador atômico e limpeza no cron.
- **M2. Hash de senha.** PBKDF2-SHA256 com 100 mil iterações (`account-api.ts:63-64,233-247`), sal de 16 bytes e comparação em tempo constante, o que é bom. A recomendação atual da OWASP para essa combinação é 600 mil, mas o WebCrypto do Workers limita as iterações. Sem regra além de 8 caracteres, sem lista de senhas comuns, sem regravação do hash no login.
- **M3. URLs de terceiros.** `avatarUrl`, `coverUrl` (`account-api.ts:744-749`) e `playerPhotoUrl` do recorde (`974`) guardam qualquer texto até 500 caracteres e aparecem publicamente em `<img>` e `background-image` (`client/src/components/account/ProfileLook.tsx:46,79-81`, `AccountAvatar.tsx:41`). Não achei execução de script, mas dá rastreamento por pixel, conteúdo ofensivo hospedado fora e `http:` misto. O cliente atual parece nunca enviar esses campos. Correção: gravar `null` ou exigir `https:` de um domínio permitido.
- **M4. Sybil e farm de contas.** Sem e-mail, captcha nem limite no cadastro, contas descartáveis podem canalizar cartas e moedas para uma conta principal pelas trocas (`server/friend-trades.ts`). Mitigação: Turnstile mais limite por IP, e restringir troca de contas com menos de 24 h.
- **M5. Mensagens do WebSocket.** O limite de 120 eventos por segundo por socket (`handlers.ts:810`) é contado dentro dos handlers, e cada evento clona e grava o estado da sala (`cloudflare-worker.ts:773`). Reduzir para uns 20 por segundo e contar antes da fila serial. O teto de 256 KiB (`shared/realtime-protocol.ts:2`, checado em `cloudflare-worker.ts:742`) é conferido depois do recebimento.
- **M6. Custo de duração dos Durable Objects.** O código usa a API de hibernação (`acceptWebSocket`, `610`), mas o `client_ping` a cada 20 s (`client/src/lib/realtimeSocket.ts:21,340`) acorda o objeto e impede a hibernação durante o jogo. Estimativa do subagente: cerca de 450 GB-s por sala-hora, por volta de US$ 5 a 6 por mil salas-hora, conferir com dados reais. Correção: `setWebSocketAutoResponse` com resposta estática, ou ping de 30 s (a sala só considera morto o socket após 75 s).
- **M7. `/api/auth/me` agrega histórico em toda abertura.** `account-api.ts:2205` passa `true` para o detalhamento por etapa, que faz `GROUP BY` em `competition_history` do próprio jogador (`387-392`) e cresce com a carreira. Guardar o detalhamento em `profile_stats` (padrão de checkpoint já existe) ou carregar só na tela do perfil.
- **M8. Consultas de leitura ineficientes.** Álbum do usuário lê em média 1.105 linhas por chamada (responde por 42% das leituras das últimas 24 h). Recordes públicos têm eficiência de leitura de 0,3% (5.140 linhas lidas para devolver poucas) e o `DISTINCT difficulty_id, category` lê 940 linhas por chamada. Revisar com `EXPLAIN QUERY PLAN` e índices cobrindo `competition_records(user_id, verified, difficulty_id, category)`. Cada uma é pequena hoje e cresce com a carreira de cada jogador.
- **M9. Observabilidade e logs.** `wrangler.jsonc` não tem bloco `observability`, então o Workers Logs está desligado e não há como investigar incidentes. Ao ligar, usar `head_sampling_rate` baixo e remover os `console.log` que imprimem nomes de jogadores (`handlers.ts:2296,2349,2423,4335,4414`) e ids de socket (`1915,4407`). Nenhum e-mail, token ou IP é registrado hoje.
- **M10. Rota desconhecida pode estourar.** `cloudflare-worker.ts:1551` usa `env.ASSETS.fetch`, mas `wrangler.jsonc` não declara `assets.binding`. Se `env.ASSETS` não existir, qualquer caminho de API não reconhecido ou arquivo ausente vira o erro 1101 da Cloudflare em vez de 404. Navegação comum cai no SPA antes do Worker. Conferir em produção pedindo uma URL inexistente com `curl`. Correção segura: declarar o binding e devolver 404 em JSON para `/api/*` desconhecido.

### Baixo

- Login devolve a conta completa (`account-api.ts:706`) enquanto `/api/auth/me` devolve `publicAccount` (`2210`). Uniformizar.
- Recordes públicos expõem `username_snapshot` e dados de time mesmo de perfil privado (`account-api.ts:1128,1138`, só nome de exibição e avatar são anulados em `1139-1143`). Anular quando `visibility <> 'public'`.
- Sessão fixa de 30 dias sem renovação (`account-api.ts:57`), cookie `HttpOnly; Secure; SameSite=Lax` (`220`) sem prefixo `__Host-`.
- Sem checagem de `Origin` nas rotas que gravam, só o `SameSite=Lax` protege (`request.json()` aceita qualquer content-type). Adicionar a checagem como defesa em profundidade.
- Erros não vazam pilha, mas o `fetch` raiz não tem `try/catch` e uma exceção vira a página 1101 em vez de JSON.
- Nomes de exibição e chat sem moderação, com Unicode e RTL liberados (`account-api.ts:739`).
- Cliente sem tratamento de 429 e 5xx, ignora `Retry-After`, os pollers não recuam (`AccountContext.tsx:533-562`). A reconexão do WebSocket recua de 250 ms a 8 s com jitter mas não pausa offline (`realtimeSocket.ts:19,326-336`). Dobrar o intervalo em 429 e 5xx até 5 min e pausar quando `navigator.onLine` for falso.
- Push: SSRF tratado (`server/push.ts:28-43`, lista de hosts, https, sem redirect). Conferir se a rota PUT (`account-api.ts:1769-1822`) também respeita o teto de 8 inscrições por usuário.
- Cron de 15 min com janela de 30 min para avisos de evento (`scheduled-push.ts:7`) pode perder um aviso se o cron atrasar mais que isso.

### Já correto (sem ação)

- SQL: todas as consultas usam parâmetros. A única interpolação são constantes do servidor e listas de `?` geradas.
- Autorização: toda rota `/api/account/*` deriva o usuário da sessão (`account-api.ts:2231-2233`). Amigos, mensagens e trocas conferem amizade aceita (`1902-1907`, `friend-trades.ts:129-134`), convites conferem destinatário (`cloudflare-worker.ts:1573-1575`), perfis respeitam `visibility` (`2137-2145`). Nenhum e-mail aparece em amigos, rankings ou `/api/users/:u`.
- Dinheiro: gastos de moedas são `UPDATE ... WHERE coins >= ?` atômicos (`server/album.ts:921,933,956,976,999,1022,1056`, `season-pass.ts:108`), resgate diário com token e `INSERT OR IGNORE` (`daily-streak.ts:69-92`), eventos principais com `requestId` (`main-events.ts:151-250`), trocas com revisão (`friend-trades.ts:455-476`), tempo de jogo com carimbo do servidor e teto de 60 s por chamada (`playtime.ts:9-26`).
- Sessão: token de 256 bits guardado como SHA-256, rotação no login. CORS: nenhum `Access-Control-Allow-*`, só mesma origem. Segredos: `.dev.vars` fora do git, chaves VAPID por variável de ambiente, nada fixo no código. Código de desenvolvimento (`server/dev-time.ts`) só age em localhost.
- Assets estáticos: sem `run_worker_first`, então arquivos existentes são servidos pela camada de assets sem invocar o Worker (não consomem requisição do Worker).

## 5. Operação para o lançamento

- **Alertas e orçamento.** A página oficial de notificações da Cloudflare não lista alerta de uso para Workers, D1 ou Durable Objects. Existe "Usage Based Billing" (categoria Billing), disponível em planos Profissional ou acima e para contas pay-as-you-go. No Workers Paid há limite de gasto configurável que bloqueia novas invocações. Ação do usuário: confirmar o plano, configurar o limite de gasto e conferir no painel D1 o uso diário nos primeiros dias. Em nosso lado dá para criar um script que rode `wrangler d1 info` e avise, mas não há alerta nativo.
- **Backup e restauração.** `CLOUDFLARE_DEPLOY.md` explica a migração (`wrangler d1 migrations apply ucl-immortals-prod --remote`) mas não menciona Time Travel nem exportação. Retenção do Time Travel: 7 dias no Free, 30 no Paid. Comando de restauração: `wrangler d1 time-travel restore ucl-immortals-prod --timestamp=<unix>`, que sobrescreve o banco no lugar. Antes de cada migração, `wrangler d1 export ucl-immortals-prod --remote --output=backup.sql`. O estado das salas dos Durable Objects não entra no Time Travel do D1. Correção pequena: acrescentar essa seção ao `CLOUDFLARE_DEPLOY.md`.
- **Degradação nos limites do plano.** No Free, ao estourar o limite diário o D1 falha e o Worker devolve 1027. O cliente não tem tela de modo degradado e mostra erro genérico. Com a recomendação do cliente (recuar no 429 e 5xx) e o jogo solo funcionando sem conta, a degradação fica aceitável.
- **Plano de migração segura.** As migrações são append-only e aplicadas antes do deploy. Falta o passo de backup antes (acima) e um ensaio no D1 local. Conferir compatibilidade com saves existentes a cada migração.
- **Moderação e abuso.** Não há como denunciar ou bloquear pessoas no social nem como suspender uma conta. Para tráfego público, prever pelo menos um jeito de o dono desativar uma conta por SQL e a regra de nomes ofensivos.

## 6. O que falta para fechar a auditoria (depende do usuário)

1. Qual é o plano da conta Cloudflare (Free ou Workers Paid). Isso muda a prioridade de quase tudo e não foi possível ler por CLI.
2. Os números do Cloudflare Analytics de requisições do Worker (requisições por dia, erros) e de Durable Objects (duração e requisições). O wrangler logado dá D1 mas não essas métricas, e não foi lido nenhum token de API fora do wrangler.
3. Confirmar em produção `curl -s -o /dev/null -w '%{http_code}' <url>/robots.txt` (M10).

## 7. Correções pequenas aplicadas (2026-11-21, sem commit)

1. **Cabeçalhos de segurança**: bloco `/*` em `client/public/_headers` com `nosniff`, `X-Frame-Options: DENY` e `Referrer-Policy`. Sem CSP, que fica para uma etapa com teste visual. As respostas da API ainda não levam esses cabeçalhos (precisa de invólucro no `fetch` do Worker).
2. **Chat aberto** (`FriendChatDialog.tsx`, vale para PC e celular, é o mesmo componente): não consulta com a aba oculta e lê de novo ao reaparecer. Custo esperado: some o gasto de cerca de 5 operações de D1 a cada 5 s por aba escondida.
3. **Teto de corpo e senha** (`server/account-api.ts`): `readJson` lê no máximo 256 KB (corpo maior é tratado como inválido) e a senha aceita no máximo 128 caracteres. O save solo mantém a leitura própria.
4. **Cadastro por IP** (`registerRateExceeded`): 10 contas por hora por IP, resposta 429 com `retry-after`, reaproveitando `auth_rate_limits` (sem migração). Sem `CF-Connecting-IP` (dev local) não limita. Custo: 1 leitura e 1 escrita por cadastro. As linhas dessa chave não são limpas pelo cron (item M1 continua aberto). Testes em `server/auth-hardening.test.ts`.
5. **Backup e restauração** no `CLOUDFLARE_DEPLOY.md`, com seção de uso e custo.
6. **Observabilidade**: bloco `observability` com 10% de amostragem no `wrangler.jsonc`, e os `console.log` de `server/handlers.ts` deixaram de imprimir nomes de jogadores. Validado com `wrangler deploy --dry-run`.

Verificação: `pnpm check` limpo, `vitest run server/` com 27 arquivos e 225 testes passando. Não afetam o guia nem as Novidades (o jogador não percebe nada além da mensagem de limite no cadastro).

Itens que exigem decisão ou spec antes: C1 (resultado solo no servidor), C2 (exclusão, exportação, privacidade e termos), C3 (binding de limite e Turnstile), A2 e A3 (salas e Origin), A4 (cache de rankings), A6 (push em lotes), A8 (recuperação de conta e sessão única).

## 8. Otimização de D1 aplicada (2026-11-21, sem commit)

Detalhes e custos esperados em [architecture/d1-usage.md](architecture/d1-usage.md), seção "Rodada de 2026-11-21". Resumo: cache curto no Worker para ranking, recordes e perfil público, envio do save solo à nuvem no máximo a cada 20 s, e intervalos maiores para presença, último acesso e tempo de jogo. O item A4 (ranking público sem cache) e parte do M7/M8 ficam atendidos por isso. Resta: detalhamento por etapa em `/api/auth/me` (M7), índices cobrindo recordes (M8) e a leitura completa do álbum em `GET /api/account/album` (necessária para a tela do álbum).

## 9. Presença fora do D1, rate limit na borda e Turnstile (2026-12-04)

- **Presença em memória no Durable Object (`server/presence.ts`, `RoomDirectory`):** em produção, `POST /api/account/presence`, `GET /api/account/friends`, abertura de troca e convites de sala leem e gravam presença em memória no singleton `RoomDirectory`, sem tocar na tabela `account_presence` do D1 (fallback para D1 permanece apenas quando o binding de DO não existe, como em testes unitários). O heartbeat de 60 s (TTL 150 s) e o intervalo de 5 min de `users.last_seen_at` foram mantidos iguais para o jogador. Custo esperado: zero leituras e zero escritas em `account_presence` no D1.
- **Rate limit na borda (`wrangler.jsonc`, `server/account-api.ts`, `server/cloudflare-worker.ts`):** bindings `ratelimits` (`RL_AUTH` 10/min por IP, `RL_ROOMS` 20/min por IP, `RL_SOCIAL` 30/min por conta/IP, `RL_API_WRITE` 60/min por conta) executados sem tocar no D1. O cron de 15 min também limpa linhas antigas de `auth_rate_limits` (> 24 h).
- **Turnstile no cadastro (`GET /api/auth/config`, `registerLocalAccount`, `TurnstileWidget.tsx`, `AuthPanel.tsx`):** quando `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` estão configurados no Worker, o cadastro carrega o widget sob demanda e valida o token na Cloudflare antes de criar a conta. Em dev local sem chaves, degrada sem bloquear.
- **LGPD (C2):** dispensado pelo usuário em 2026-12-04.
