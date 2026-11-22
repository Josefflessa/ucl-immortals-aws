# Social (hub de amigos)

Status: **implementado e simplificado** (2026-11-01). Substitui a antiga sub-aba "Amigos" da conta; a rota interna continua `friends` (links de push `?open=friends|chat` seguem valendo), o rótulo é **SOCIAL**.

## Decisões do usuário

- 2026-11-01: sem feed de atividade, sem presentes entre amigos, sem ranking entre amigos e sem tela de privacidade (aparecer offline, aceitar pedidos, lista de bloqueados). A página segue a estrutura das outras páginas da conta (`SectionHeader` simples, painel de adicionar, abas).
- 2026-11-01: a troca é **ao vivo**, como a negociação da competição: cada um coloca só as próprias cartas e espera o outro; se os dois aceitarem e nada mudar por 5 segundos, a troca acontece (a contagem aparece na tela; cancelar antes cancela a troca). Escolher cartas precisa ser fácil mesmo com muitas.

## Telas (`client/src/components/social/`)

- `SocialPage`: `SectionHeader` "Social", painel para adicionar por nome de usuário (e copiar o link de convite `/?add=usuario`, que preenche o campo) e abas **Amigos · Conversas · Pedidos** (estilo `ui-tabs--friends`).
- `FriendsPanel`: busca; seções Disponíveis, Ocupados e Offline (com "visto há X"); atalhos de conversa e troca por linha (troca só com o amigo disponível; ponto dourado = convite de troca esperando você). Tocar na linha abre `FriendDetailDialog` (ver perfil, conversar, trocar, remover).
- `ConversationsPanel`: lista por atividade; a partir de `lg` a conversa abre ao lado, abaixo disso em modal. Mensagens expiram em 24 h.
- `RequestsPanel`: pedidos recebidos e enviados.
- `PlayerActionDialog` (2026-11-21, `PublicProfileModal.tsx`): tocar num cartão do ranking geral ou dos recordes (`RankingsSection`, PC e celular) abre um menu pequeno do jogador, no mesmo molde do `FriendDetailDialog`, com **Ver perfil** e **Adicionar amigo** (ou "Aceitar pedido", "Pedido enviado", "Vocês são amigos"). Visitante e o próprio jogador só veem "Ver perfil". Ver perfil abre o `PublicProfileModal` (o mesmo da aba Amigos, sem ações de amizade) e fechar volta ao menu. O pedido de amizade fica no menu de propósito, não dentro do perfil (preferência do usuário, 2026-11-21). Custo: o menu lê só a lista de amigos pelo cache da conta, e o perfil é lido só ao tocar em Ver perfil.
- Regras puras em `socialModel.ts` (com testes).

## Troca ao vivo (mesa)

- Fluxo: Trocar (amigo disponível) → `TradeRoom` abre e o convidado recebe o pop-up `TradeInvitePrompt` (montado no `App`, consulta `/api/account/trades` a cada 4 s, além do push) → "Entrar na troca" → os dois escolhem cartas repetidas em `TradeCardPicker` (busca, raridade, ordem e páginas do álbum) e veem a oferta do outro em tempo real (~1,5 s, pausado enquanto a aba está oculta) → **Aceitar troca** → com os dois aceitos, contagem de 5 s no topo da mesa → o servidor troca as cartas.
- Qualquer mudança de cartas ou desfazer o aceite zera os aceites e a contagem. "Cancelar troca" (ou fechar a mesa) cancela para os dois, inclusive durante a contagem. Sessão fecha após 15 min sem mudança.
- A paginação do seletor usa o mesmo padrão de índice zero da galeria do álbum. Se a resposta de entrada se perder, o convite consulta se a entrada foi registrada e recupera a mesa; falhas temporárias ao entrar, recusar ou cancelar mantêm a ação recuperável. Falhas de consulta não substituem uma oferta com revisão mais nova.
- Servidor (`server/friend-trades.ts`): `ready` só grava `ready_at`; `complete { revision }` executa depois de 5 s do `ready_at` (os dois clientes chamam; só um executa, o outro recebe o resultado). Execução revalida tudo e roda num único `db.batch` (CHECK `spare >= 0` garante rollback). Uma reivindicação `processing` abandonada por mais de 60 s volta para negociação com aceites zerados e revisão incrementada; a transferência exige a revisão reivindicada, evitando que uma execução antiga mova cartas depois da recuperação. Repetir `complete` para uma troca aceita também sincroniza recompensas de páginas do álbum caso a execução anterior tenha sido interrompida depois da transferência. 1 a 10 cartas por lado, só repetidas, os dois lados com ao menos uma.
- Contrato: `shared/game/social.ts`.

## Servidor e dados

- `migrations/0043_social_hub.sql` e `0044_social_live_trade.sql` (reconstrói `album_friend_trades`, remove `account_social_settings`): `friendships.blocked_by`, `friend_favorites`, `album_friend_trade_items`, `revision`, `ready_at`, `addressee_joined`.
- `server/social.ts`: lista de amigos (última mensagem, trocas), bloqueio (sem UI por ora; impede novos pedidos e apaga conversa/troca), favoritos.
- Testes: `server/social.test.ts`.

## Fora de escopo (por ora)

Favoritar amigos (removido a pedido; o servidor ainda guarda `friend_favorites`), feed de atividade, presentes, ranking entre amigos, privacidade/bloqueio com tela, jogadores recentes/sugestões, convidar para sala a partir do Social.

## Chat e teclado do celular (2026-11-15)

O campo de mensagem nunca fica `disabled` enquanto envia (usa `readOnly`), o botão Enviar não rouba o foco (`onMouseDown` com `preventDefault`) e o foco volta ao campo depois do envio. Antes, desabilitar o campo focado tirava o foco e fechava o teclado a cada mensagem enviada. A conversa só rola para o fim quando chega ou sai mensagem, não a cada consulta de 5 s. Em `components/social/FriendChatDialog.tsx`.
