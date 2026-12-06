# Próxima temporada (Temporada 1 — Valhalla)

**Status (2026-11-13):** implementado, falta só ver em produção a partir de 15/11. Calendário, servidor, passe, missões, telas, artes, cosméticos, gramado e a Única do Haaland estão no código, com testes. Nada foi publicado nem commitado. Os números de economia vêm de uma base pequena (seção 9) e devem ser revistos nas duas primeiras semanas.

## 0. Decisões do usuário (2026-11-13)

| Decisão | Efeito no plano |
|---|---|
| Tema **Valhalla** (o usuário descartou A Virada, Eclipse e os temas de futebol literal) | Seção 2 |
| Carta Única do campeão: **Haaland** (temática viking) | Carta nova, não existe Única dele ainda (seção 2) |
| A Temporada 1 começa **dia 15** (entendido como 15/11/2026, domingo) e vai até **31/12** | A Temporada 0 passa a fechar em 15/11 e não em 17/11. Ajuste de calendário urgente (seção 1) |
| Premium pago com a moeda do jogo | Sem pagamento real |
| O passe enche com as **missões** diárias e semanais da temporada | XP só de missões. Os pontos de ranking não dão XP |
| O **solo conta igual ao online**, e pode haver missões que exijam o online | Sem teto solo. Algumas missões são só online (seção 5) |
| Missões têm **tela própria** | Seção 7 |
| Ranking usa a faixa da temporada e a recompensa da temporada fica na tela da Temporada | Seção 7 |
| Todas as temporadas duram ~45 dias, alternando entre o dia 15 e o dia 1 (15/11, 01/01, 15/02, 01/04...) | Calendário implementado em `shared/game/seasons.ts`. A Temporada 1 tem 47 dias |
| Itens exclusivos não voltam à loja, só para quem ganhou | Fechado |
| Semanas, preço do premium, nomes e fontes: "como achar melhor" | Decididos na seção 9 |
| Foto do Haaland enviada pelo usuário | Pronta para a Única, entra na etapa da carta |
| Pode criar assets com o Codex CLI, com cuidado de design | Seção 8 |
| Refazer a arte da faixa da Temporada 0 e criar a da 1, 2D abstrata cobrindo a faixa inteira, com fonte própria para o nome | Seção 2 |

## 1. O que já existe e dá para reaproveitar

| Peça | Onde | Uso |
|---|---|---|
| Janelas de temporada | `shared/game/seasons.ts` (`SEASON_ZERO_END`, `seasonEnd`, `seasonBounds`, `currentSeason`) | Ajustar o fim da Temporada 0 e da Temporada 1 (abaixo) |
| Prêmio do Top 10 | `seasonPrize`, `server/seasons.ts`, tabelas `season_rewards` e `season_finalizations` (migrações 0032, 0033) | Mantém. O pagamento da Temporada 1 acontece em 01/01/2027 |
| Tema da temporada | `SEASON_THEMES` (moldura, capa, Única) | Entrada `1`, e novos campos de nome, fonte e faixa |
| Faixa do Início | `SEASON_STRIP_ART` em `HomeMobile.tsx` | Duplica a arte do tema. Vai para o próprio tema |
| Painel e resgate de prêmios | `SeasonPanel.tsx`, `claimSeasonReward` | Resgate e prêmios mudam para a tela da Temporada |
| Moedas por competição | `competitionCoinReward` (Imortal: campeão 250, vice 200, semifinal 150, quartas 100, oitavas 63, playoff 38, fase de liga 13. Bronze campeão 25), ×2 de sexta a domingo | Régua para dimensionar o passe |
| Recompensa diária | `shared/game/dailyStreak.ts` (sequência de dias, pacotes 1×, 2×, 2× e 3× por semana da sequência) | Mudou em 2026-11-14, ver `recompensa-diaria-sequencia.md` |
| Rotação à meia-noite de São Paulo | `nextSaoPauloMidnight` e `mainEventRotationDay` em `mainEvents.ts` | Reinício das missões diárias (mover para util compartilhado) |
| Itens com quantidade | `user_inventory`, `INVENTORY_ITEMS`, `inventory_grants` | Pacotes e itens do passe |
| Idempotência e checkpoints | `INSERT OR IGNORE`, migração 0052 | Mesmo padrão dos eventos |
| Cosméticos | `AVATAR_FRAMES` (`events.ts`), `shared/profileCovers.ts`, estilos de nome | Itens do Top 3 e do premium |
| Fontes locais | `client/public/` com `_headers` de cache | Fonte da temporada (sem hotlink) |
| Cartas de Haaland | `pnpm catalog haaland`: `haaland` (Manchester City 22/23, lendária 91), `haaland_borussia`, `haaland_molde_2017_18` | A Única é uma carta nova, de pool próprio |

Não reaproveitável: o mural de **Missões** da campanha (`shared/game/missions.ts`) paga créditos da competição, guarda o estado no save ou na sala (sem tabela D1) e mostra só 2 missões ativas. As missões da temporada são outro sistema, de conta, com tabela D1. Só dá para reusar as ideias de regra.

**Calendário (urgente).** Hoje o fim da Temporada 0 está fixo em 17/11 (`SEASON_ZERO_END`) e `seasonEnd(n)` calcula sempre o dia 17. Proposta:

| Temporada | Início | Fim (exclusivo) | Duração |
|---|---|---|---|
| 0 | tudo antes | 15/11/2026 00:00 (São Paulo) | encurtada em 2 dias |
| 1 | 15/11/2026 | 01/01/2027 00:00 (termina no fim de 31/12) | 47 dias |
| 2 em diante | 01/01/2027 | 15/02/2027, depois 01/04, 15/05, 01/07, 15/08, 01/10, 15/11 | cerca de 45 dias cada, alternando dia 1 e dia 15 (decisão do usuário) |

Muda `SEASON_ZERO_END`, `seasonEnd`, o comentário do arquivo, `seasons.test.ts` e os textos "dia 17" onde houver. Sem migração, pois ranking e prêmios usam `seasonBounds`. **Hoje é 13/11:** o ajuste precisa estar no ar antes de 15/11 00:00, senão a Temporada 0 segue até o dia 17 e as competições dos dias 15 e 16 contam nela. Quem estiver com competição em andamento no virar do dia conta na temporada do momento em que concluir (`completed_at`).

## 2. Tema, faixa e logotipo

**Valhalla.** O salão onde os guerreiros que morreram em combate festejam para sempre, a história do jogo contada de outro jeito: os Imortais. A Temporada 0 foi o céu e o observatório (Gênese). A Temporada 1 é o salão, com a identidade grafite e ouro e o ouro contido, sem brilho.

**Tudo gerado por IA (decisão do usuário, 2026-11-13).** Nada de fonte feita por código para o título: cada temporada tem um **logotipo** (`wordmark`) gerado por IA e uma **faixa** (`strip`) abstrata e 2D, ambos no tema (`SEASON_THEMES`, `shared/game/seasons.ts`). Geração pelo Codex CLI (skill `ucl-immortals-imagegen`), logotipo em fundo verde #00B140 removido por chave de cor.

| Arte | Arquivo | Detalhe |
|---|---|---|
| Logotipo Temporada 0 | `seasons/wordmark-0-v1.webp` | Letras finas e geométricas, o 0 como duas órbitas com um planeta |
| Logotipo Temporada 1 | `seasons/wordmark-1-v1.webp` | Letras angulares e pesadas, esculpidas, ouro com borda de bronze |
| Faixa Temporada 0 | `seasons/season-0-v3.webp` | Carta astronômica abstrata, 2:1, cobre a faixa e a barra do topo |
| Faixa Temporada 1 | `seasons/season-1-v2.webp` | Três tranças nórdicas empilhadas, 2:1, com a esquerda mais calma para o texto |
| Moldura do Top 3 | `frames/valhalla.webp` | Ferro escuro com entrelaçado dourado e lanças cruzadas. As quatro molduras Valhalla têm espessura média (2026-11-13): a primeira versão era grossa demais e a de 60% fina demais, a final tem cerca de 80% da primeira, e a escala do componente vem da abertura medida |
| Borda do card da Início (PC) | `seasons/frame-N.webp`, `frame-N-medal.webp`, `frame-N-edge-h.webp`, `frame-N-edge-v.webp` | Kit gerado por IA no vocabulário da faixa (Gênese: sol, órbitas e constelações. Valhalla: trança nórdica e chave grega), no mesmo formato da borda do evento principal. **Toda temporada nova precisa do seu kit**: registre em `SEASON_FRAME` (`HomeMobile.tsx`) e na pré-carga do PC (`WIDE_HOME_ART`). Só vale para o card do PC, o celular não mudou. Filete fino (5px) de propósito: a primeira versão (9px) ficou grossa demais (2026-11-21) |
| Capa do Top 2 | `profile-covers/valhalla-portal.webp` | Pixel art, o portal de Valhalla |
| Única do campeão | `cards/haaland_valhalla_bg.webp` e `players/unico/haaland_valhalla.webp` | Fundo gerado por IA. O recorte parte da foto do usuário (399×501), feito com GrabCut guiado por uma máscara de IA, sem redesenhar o rosto nem a camisa |
| Fundos de avatar das molduras | `profile-backgrounds/valhalla*.webp` | Cada moldura traz o seu: Valhalla (runa), Corvos (fiorde), Valquíria (trono) e Yggdrasil (gelo), 512×512 |
| Passe: 3 molduras | `frames/valhalla-corvos.webp`, `valhalla-yggdrasil.webp`, `valhalla-dourada.webp` | Escala de encaixe por chave em `AvatarFrame.tsx` |
| Passe: 4 capas | `profile-covers/valhalla-salao.webp`, `valhalla-aurora.webp`, `valhalla-yggdrasil.webp`, `valhalla-fiorde.webp` | Pixel art |
| Passe: 6 estilos de nome | `nameStyles.ts`, `styledName.css` | Uma fonte de jogo por variante (hospedadas), com variantes Bronze, Runa, Prata, Ouro, Gelo e Imortal |
| Passe: gramado | `pitchSkins.ts`, `pitchThemes.ts`, `LivePitch.tsx`, `livePitch.css` | Piso de salão em losangos azul-petróleo, linhas de ouro, valknut com anéis no meio, cantos de entrelaçado, escudos nas placas, pedras de runa e braseiros, aurora fria e neve (refeito a pedido do usuário, que achou a primeira versão pouco característica) |

Os seis estilos de nome têm uma fonte de jogo e uma textura de material gerada por IA cada (aprovado pelo usuário em 2026-11-13: "ficou muito bom"). Fontes hospedadas em `client/public/fonts` e declaradas em `fonts.css`: Bronze Germania One, Runa Texturina, Prata Cinzel Decorative, Ouro UnifrakturCook, Gelo Metal Mania e Imortal Caesar Dressing (todas SIL OFL). Texturas em `client/public/name-styles/valhalla-*.webp` (192 px, bronze martelado, pedra de runas, aço escovado, ouro, gelo e esmalte imperial). A textura é `background-image` com `background-clip: text` (nunca o atalho `background`, que desfaz o recorte) e o contorno e a base vêm de `drop-shadow` no elemento externo. Cada variante tem tamanho ótico próprio em `styledName.css`.

**Uma tela, três abas (2026-11-13).** A tela Temporada tem as abas **Passe**, **Missões** e **Prêmios**, em colunas iguais (`ui-tabs--equal`, a mesma estrutura dos Eventos). As missões deixaram de ter tela própria (o usuário pediu como aba). Numa temporada sem passe (a 0) só aparece a aba Prêmios. Sem ícone de coroa: a oferta da trilha Premium (`ImortalOffer`) mostra a moldura exclusiva sobre a capa exclusiva, e o detalhe da trilha é uma pequena gema dourada (`.sp-gem`).

**Como ver a Temporada 1 antes de 15/11 (só em desenvolvimento).** Abra o jogo com `?hoje=2026-11-20`: o cliente e o worker local passam a agir como se fosse esse dia (`client/src/lib/devTimeTravel.ts` e `server/dev-time.ts`, cabeçalho `x-dev-now`, ignorado fora de localhost). Uma etiqueta "Relógio simulado" aparece no canto. Para voltar ao relógio real, abra com `?hoje=agora`. Antes, aplique as migrações no D1 local: `npx wrangler d1 migrations apply ucl-immortals-prod --local`.

**Tela da temporada (pedido do usuário, 2026-11-13).** O fundo da tela é o da própria temporada (`SeasonBackdrop`: a arte do tema grande e escura sobre a cor-base `backdropBase`, no lugar dos losangos das outras telas). Os prêmios do ranking foram refeitos (`components/season/SeasonPrizes.tsx`): o campeão num painel só, com tudo o que ganha (moedas, pacotes, Única, moldura e fundo de perfil) arrumado numa grade, o 2º e o 3º lado a lado, o 4º ao 10º como tabela e as regras recolhidas.

**Visualização dos cosméticos (pedido do usuário, 2026-11-13).** Todo cosmético do passe abre em tela cheia (`PassRewardPreview`): a moldura sobre o avatar do jogador com o fundo dela, a capa como cabeçalho do perfil, o estilo de nome no nome dele e o gramado em `PitchPreview`.

**Faixa imersiva no Início (pedido do usuário, 2026-11-13).** A arte da faixa sobe por trás da barra do topo (foto de perfil, moedas, sino, som), cobre a largura toda e escurece de baixo para cima (clara no alto, escura onde encontra o campo), com um véu leve à esquerda para os textos. As faixas foram refeitas em 2:1 (mais altas) porque a primeira versão, em 3:1, ficava quase apagada embaixo.

## 3. Recompensas da temporada

**Top 10:** mantém a tabela atual (1º: 3000 moedas e 2 pacotes imortais, do 6º ao 10º: 500 e 2 ouro) com os exclusivos da Temporada 1 (Haaland para o campeão). Só entram contas de perfil público com pontos maiores que zero (`finalizeSeason`). Fica na tela da Temporada, com o resgate.

**Participação:** é a trilha gratuita do passe (seção 4), então vale para perfil privado e para quem não chega ao Top 10. O passe vale por volume para todos e o Top 10 vale por prestígio e exclusivos (Única, capa, moldura). A trilha gratuita não inclui carta Única nem peça exclusiva do ranking.

## 4. Passe de batalha

| Item | Proposta (hipótese) |
|---|---|
| Duração | A da temporada: 15/11 a 31/12 (47 dias) |
| Níveis | 40 e mais 6 níveis bônus (41 a 46) |
| XP | **Só de missões.** Diária 30 XP, semanal 120 XP |
| XP por nível | 125 constante |
| Potencial de XP | Cerca de 6.400 (diárias 90 por dia × 47 dias, semanais 360 por semana × 6 semanas cheias). Os 40 níveis pedem 5.000 XP (cerca de 78%) e os bônus fecham em 5.750 (cerca de 90%) |
| Trilha gratuita | 1 recompensa por nível, com 5 cosméticos (inclui a tela de gol Fiorde dos Corvos, nível 38) |
| Trilha premium | 1 recompensa por nível, com 12 cosméticos (o conjunto Valhalla, inclui a tela de gol Salão de Valhalla, nível 33) |
| Compra do premium | Moedas da conta, uma vez por temporada. 2.000 é hipótese. Pode ser comprada a qualquer momento, e os níveis já ganhos liberam a trilha retroativamente |

Ritmo das recompensas (hipótese, revisado a pedido do usuário, que achou a primeira versão fraca). Ideia: o premium tem um conjunto Valhalla de 11 cosméticos e uma recompensa de destaque a cada poucos níveis, e a trilha gratuita também ganha cosméticos e pacotes. Níveis sem destaque dão 30 moedas.

**Trilha premium** (cosméticos em negrito):

| Nível | Recompensa | Nível | Recompensa |
|---|---|---|---|
| 1 | **Estilo de nome Valhalla Runa** (na hora da compra) | 25 | **Estilo de nome Valhalla Gelo** |
| 3 | Envelope ouro | 27 | Pacote ouro |
| 5 | **Estilo de nome Valhalla Ouro** | 30 | **Gramado Valhalla** |
| 7 | Pacote prata | 32 | Envelope lendário |
| 10 | **Moldura Corvos** | 35 | **Moldura Yggdrasil** |
| 12 | Envelope ouro | 37 | Pacote lendário |
| 15 | **Fundo de perfil Yggdrasil** | 40 | **Estilo de nome Valhalla Imortal** |
| 17 | Pacote ouro | 43 (bônus) | **Fundo de perfil Aurora** |
| 20 | **Fundo de perfil Salão** | 44 e 45 (bônus) | Pacote lendário e envelope lendário |
| 22 | Envelope lendário | 46 (bônus) | **Moldura Valquíria** (coroa de penas douradas, o maior prêmio do passe) |
| | | demais níveis | 30 moedas |

**Trilha gratuita:**

| Nível | Recompensa |
|---|---|
| 5 | Pacote bronze |
| 8 | **Estilo de nome Valhalla Bronze** |
| 10 | Pacote prata |
| 15 | Pacote prata |
| 18 | **Estilo de nome Valhalla Prata** |
| 20 | Pacote ouro |
| 28 | **Fundo de perfil Fiorde** |
| 30 | Pacote ouro |
| 35 | **Moldura Muralha de Escudos** (escudos redondos vermelhos e dourados, fundo de salão com brasas) |
| 40 | Pacote lendário |
| 41 a 46 (bônus) | Envelope bronze, prata e ouro e moedas |
| demais níveis | 30 moedas |

**O fundo do avatar é parte da moldura (correção do usuário, 2026-11-13).** No jogo cada moldura já traz o seu fundo (`FRAME_BACKGROUND_IMAGES` em `shared/profileAppearance.ts`), então fundo de avatar nunca é recompensa avulsa. As molduras Valhalla, Corvos, Dourada e Yggdrasil trazem os seus. "Fundo de perfil" é a capa.

**Conta de valor (hipótese, usando `SHOP_PACK_PRICE`: bronze 60, prata 120, ouro 250, lendário 400, e envelope em cerca de 40% do pacote):**

| | Gratuita | Premium |
|---|---|---|
| Moedas | ≈ 930 | ≈ 690 |
| Pacotes e envelopes (valor de loja) | ≈ 1.200 | ≈ 1.540 |
| Cosméticos | 3 | 11 |
| Valor total sem cosméticos | ≈ 2.100 | ≈ 2.230 |

Com o preço de 2.000, o premium devolve só ≈ 690 em moedas, então tira cerca de 1.300 da economia e o resto volta como cartas e cosméticos. O valor das embalagens precisa ser conferido contra a economia real antes de fechar.

**Custo de arte do conjunto Valhalla (feito):** 3 molduras no passe (Corvos, Yggdrasil e Dourada) mais a do Top 3, 4 capas no passe (Salão, Aurora, Yggdrasil e Fiorde) mais a do Top 2, 6 estilos de nome (só CSS sobre a fonte própria) e 1 gramado.

**Pay-to-win:** nenhum. O que se compra é cosmético, pacote comum e moeda. A Única é só do campeão do ranking. Quem paga com moedas só ganha mais se jogar as missões.

## 5. Missões da temporada

Nome ao jogador: **Missões**, com tela própria. Para não confundir com o mural de Missões da campanha, a tela e as chamadas dizem "da temporada" (pergunta aberta).

| Tipo | Quantidade | Reinício | Recompensa |
|---|---|---|---|
| Diária | 3 | Meia-noite de São Paulo | 30 XP cada |
| Semanal | 3 | Blocos de 7 dias a partir do início da temporada (domingo 15/11 a sábado 21/11 e assim por diante). A última semana, de 27 a 31/12, é parcial | 150 XP cada |

Só XP. Moeda e pacote vêm do passe, o que mantém a economia em um lugar. A semana de blocos desta proposta não coincide com a segunda a domingo dos pacotes semanais (pergunta aberta).

Medição no servidor hoje, sem dados novos: `competition_history` guarda modo (`solo` ou `online`), dificuldade, campeão, fase final (`finish_stage`), pontos e `completed_at`. Solo e online contam igual. Somente missões semanais podem exigir online e filtram por `mode = 'online'`; as diárias podem ser concluídas no solo.

Catálogo atual (`shared/game/seasonMissions.ts`). Cada dia sorteia 3 das 27 diárias, uma de cada grupo de 9, e cada semana sorteia 3 das 27 semanais, de forma determinística pela data. A dificuldade mínima conta "ou acima". **Regra de desenho (pedido do usuário, 2026-11-13): nenhuma missão se cumpre com uma competição só**, então um título não fecha as três do dia. Há teste para isso.

| Grupo | Diárias (30 XP) |
|---|---|
| Jogar | Concluir 3 competições. Concluir 2 competições. Concluir 2 competições em Lendário ou acima |
| Ir longe | Chegar às semifinais ou além 2 vezes em Ouro ou acima. Chegar à final 2 vezes. Chegar às quartas ou além 2 vezes em Lendário ou acima |
| Desafio | Somar 150 pontos de competição no dia. Concluir 4 competições. Ser campeão 2 vezes em Prata ou acima |

| Semanais (150 XP) |
|---|
| Concluir 12 competições |
| Concluir 6 competições **online** |
| Ser campeão 4 vezes em Lendário ou Imortal |
| Chegar à final 4 vezes em Ouro ou acima |
| Somar 600 pontos de competição na semana |
| Concluir competições em 4 dificuldades diferentes |
| Jogar em 6 dias diferentes da semana |
| Ser campeão **online** 4 vezes em Ouro ou acima |

**Missões extras do Imortal (2026-11-16, pedido do usuário):** quem tem a trilha Imortal da temporada ganha 2 missões diárias e 1 semanal a mais (ajustado no mesmo dia, pedido do usuário), sorteadas do resto do mesmo catálogo (sem repetir as do quadro comum) e com o mesmo XP. Elas aparecem com a etiqueta "Premium" (o nome que o jogador vê para a trilha). O XP das extras de dias e semanas já passados também conta, então comprar no meio da temporada não perde nada. Fonte: `dailyMissionsForKey`/`weeklyMissionsForKey` com `premium`.

Garantia: nenhuma diária exige multiplayer, e pelo menos uma das 3 semanais é online. Textos finais das missões só com aprovação do usuário.

Antiabuso:

- **Progresso derivado, nunca enviado.** O servidor calcula pelo histórico da janela do período, como `evaluateGameEvent`, e o cliente só pede o resgate.
- **Resgate idempotente** por (conta, período, missão), com `INSERT OR IGNORE` na mesma transação do XP.
- **Histórico solo autodeclarado** (`server/account-api.ts`: só o online é gravado pelo servidor). O ranking já tem esse risco e o usuário decidiu que o solo conta igual. O passe só dá XP, que vira moedas e pacotes limitados, então o dano fica restrito. Vale vigiar a taxa de competições por conta (alerta, sem mudar a regra) e manter as missões de maior valor com online.
- A seleção das missões do dia é determinística pela data (como a rotação de banners), igual para todas as contas.

**Regras de fim de temporada (recomendação, a aprovar):**

| Caso | Regra |
|---|---|
| Competição que atravessa a meia-noite | Conta no período do `completed_at`, o mesmo critério do ranking |
| Níveis alcançados e não resgatados | Continuam resgatáveis depois do fim. O XP só nasce de missões dentro da janela, então ninguém ganha nível depois |
| Premium | Só pode ser comprado durante a temporada. Quem comprou resgata depois normalmente |
| Itens exclusivos | Não voltam à loja (a definir pelo usuário, veja as perguntas) |
| Missões não resgatadas do dia | Perdem-se na virada do dia, e as da semana na virada da semana. O resgate é um toque, sem pedir confirmação |
| Conta nova no meio da temporada | Começa no nível 0, as missões do dia valem normalmente |
| Sem conta | Vê a tela com cadeado e o aviso "Precisa de conta" |
| Aviso de início da temporada | Opcional, pelo cron de push existente (preferência de 2026-11-03 para eventos), uma chave idempotente |

## 6. Modelo de dados, endpoints e `shared/` (implementado em 2026-11-13)

O XP é **derivado** do histórico de competições e não tem tabela. Cada dia e cada semana da temporada sorteia as missões de forma determinística e o servidor soma as que o histórico cumpre. Não há "resgate" de missão, então abrir ou não a tela não faz perder XP. O catálogo e o sorteio não podem mudar com a temporada em andamento.

Migração `0053_season_pass.sql` (append-only):

| Tabela | Colunas principais | Para quê |
|---|---|---|
| `season_pass_purchases` | `season`, `user_id`, `price`, `purchased_at`, PK (`season`, `user_id`) | Compra da trilha Premium, com débito de moedas na mesma batch |
| `season_pass_claims` | `season`, `user_id`, `track`, `level`, `token`, `claimed_at`, PK (`season`, `user_id`, `track`, `level`) | Recompensa de nível resgatada. O `token` por requisição garante que só uma das chamadas concorrentes conceda |

Endpoints (`server/account-api.ts`, regra em `server/season-pass.ts`):

| Endpoint | Função |
|---|---|
| `GET /api/account/season-pass?season=N` | XP, nível, trilha Premium, resgates e o quadro de missões do dia e da semana (404 `no_pass` sem passe) |
| `POST /api/account/season-pass/premium` | Compra a trilha Premium com moedas, só durante a temporada |
| `POST /api/account/season-pass/claim` | Resgata `{ season, track, level }`. Níveis alcançados continuam resgatáveis depois do fim |

Em `shared/`: `seasonMissions.ts` (catálogo de 27 diárias e 27 semanais, períodos, sorteio, avaliação, quadro e XP), `seasonPass.ts` (níveis, recompensas e `SEASON_PASSES`) e `seasons.ts` (calendário e tema com nome, fonte e faixa). Testes: `shared/game/seasonMissions.test.ts`, `server/season-pass.test.ts`, `shared/game/seasons.test.ts`.

## 7. Telas

Todas passam primeiro por protótipo em `#proposta-temporada` (componentes separados e reativos) e só ligam com aprovação. Texto novo só com o ok do usuário.

| Tela | Conteúdo |
|---|---|
| **Temporada** (nova) | Faixa de ponta a ponta no topo (arte e fonte do tema), contagem dos dias restantes, trilha do passe (gratuita e premium, nível atual, compra do premium), prêmios do Top 10 com o resgate. Substitui o modal de prêmios do `SeasonPanel` |
| **Missões** (nova, própria) | Diárias e semanais com progresso, XP de cada uma e o nível do passe. Tem atalho para a Temporada |
| **Ranking** (melhorada) | Usa a mesma faixa da temporada no topo, com o seletor de temporada, e a classificação logo abaixo. Prêmios saem daqui e ficam na Temporada |
| **Início** | A faixa da temporada continua e passa a abrir a tela da Temporada. Sem bloco novo (composição aprovada). Pendência de missões ou resgate pode aparecer como detalhe discreto na faixa, sem barra de progresso (rejeitada em 2026-11-13) |
| Sem conta | Mesmas áreas com cadeado e o aviso "Precisa de conta" (`requireAccount`) |

A entrada da tela de Missões é pergunta aberta: dentro da Temporada, na barra de abas do celular (só ícone, o objeto "pergaminho" já existe) ou nos atalhos laterais do Início.

## 8. Etapas de entrega (tudo no mesmo chat)

| Etapa | Entrega | Estado |
|---|---|---|
| 1 | Calendário (`seasons.ts`, testes, texto do `SeasonPanel`) | Feito |
| 2 | Contrato em `shared/`, migração `0053`, `server/season-pass.ts`, endpoints e testes | Feito |
| 3 | Logotipos, faixas e fonte do estilo de nome | Feito |
| 4 | Artes por IA (molduras, capas, fundos, textura) e cosméticos nos catálogos | Feito |
| 5 | Telas: Temporada (passe e prêmios), Missões da temporada, Ranking com o banner, faixa imersiva no Início | Feito |
| 6 | Única do Haaland (carta, estilo, tema da Temporada 1) | Feito |
| 7 | Documentação, memória, skills, `pnpm check` e testes | Feito |

**Ainda não visto ao vivo:** o passe e as missões só existem a partir de 15/11. Eu conferi as telas simulando a data e a resposta do servidor no navegador, e o servidor e as regras com testes (D1 em memória). Revise com a conta real depois de 15/11.

**Riscos:** base de produção pequena (a calibração é provisória), solo autodeclarado inflando XP, passe em paralelo com a Bola de Ouro (até 25/11) e com o ×2 de sexta a domingo, inflação de moedas, perfil privado fora do Top 10, faixa dividida entre Início, Ranking e Temporada em larguras diferentes.

## 9. Decisões finais e dados de produção

**Dados reais do D1 de produção** (consulta de agregados em 2026-11-13, últimos 30 dias, sem dados pessoais):

| Medida | Valor |
|---|---|
| Competições concluídas | 160 (136 solo, 24 online) |
| Contas que concluíram alguma | 8 (3 no solo e 5 no online) |
| Dias ativos por conta | cerca de 7 em 30 |
| Competições por dia ativo | média 3,1 e máximo 17 |
| Resultado | 89 de 160 foram campeão no Imortal (a base é pequena e concentrada) |

Leitura: a base é pequena, então os números do passe são provisórios e serão revistos nas duas primeiras semanas. Uma conta ativa joga cerca de 3 competições por dia e ganha em torno de 750 moedas num dia de Imortal. Com 3 dias ativos por semana, o XP chega a cerca de 4.200 (nível ~34 de 40), e quem joga todo dia passa de 6.700.

| Decisão | Valor |
|---|---|
| Preço do premium | **3.000 moedas** (o 2.000 era barato demais para quem ganha 250 por título Imortal) |
| Semanas das missões | Blocos de 7 dias contados do início da temporada. O dia de reinício é o dia da semana em que a temporada começa e a tela mostra a contagem. O último bloco pode ser parcial |
| Nome da tela de missões | "Missões da temporada", com o rótulo curto "Missões" e o emblema da temporada para não confundir com o mural da campanha |
| Nome do passe | "Passe de Valhalla", com as trilhas **Gratuita** e **Imortal** (premium) |
| Atalho de Missões | Cartão dentro da tela Temporada e um detalhe discreto na faixa do Início quando há missão para resgatar |
| Fontes | Substituído: logotipos por IA (seção 2). Só sobrou a fonte do estilo de nome |
| Itens exclusivos | Não voltam à loja |

## Divergências entre documentação e código

| Onde | Divergência |
|---|---|
| `docs/agent/PROJECT_MAP.md` | Diz migrações até `0050` (verificado em 2026-10-29), mas existem `0051` e `0052` |
| Nome da Temporada 0 | O pedido chama de "observatório", mas o código dá "Temporada 0" à moldura `genese` e "Observatório estelar" só à capa. `SeasonTheme` não tem campo de nome nem de fonte |
| Arte da faixa | Fica em dois lugares (`SEASON_THEMES` e `SEASON_STRIP_ART` em `HomeMobile.tsx`), a memória cita só o tema |
| Missões | O mapa associa missões a "APIs de conta quando persistido", mas não há tabela D1 de missões. O estado vai no save ou na sala |
| Calendário | `seasons.ts` e a documentação descrevem temporadas de um mês a partir do dia 17 e a Temporada 0 fechando em 17/11. As decisões de começar em 15/11 e ir até 31/12 contradizem isso |
| Prêmio do Top 10 | O código só premia perfil público com pontos maiores que zero |

**Fim forte do passe (pedido do usuário, 2026-11-13).** Os melhores prêmios ficam no fim para motivar a terminar: a moldura Valquíria (asas douradas) é o nível 46 e nenhum estilo de nome fecha a trilha. As molduras Valhalla (Top 1) e Valquíria foram redesenhadas para não repetir o esqueleto da moldura da Temporada 0 (anel com quatro losangos e brasão no topo). Nenhuma moldura pode ser igual ou parecida com outra.

**Reservas de missões (pedido do usuário, 2026-11-13).** A reserva tem pelo menos 25 diárias e 25 semanais (hoje 27 e 27), para a temporada rodar sem repetir. A tabela acima mostra os modelos de cada grupo, a lista completa está em `shared/game/seasonMissions.ts`. Teste garante o tamanho mínimo, ids únicos e que nenhuma missão fecha com uma competição só. Não troque o catálogo nem o sorteio com a temporada em andamento, pois o XP é derivado deles.
**Molduras (2026-11-13).** O encaixe de cada moldura vem da abertura medida por preenchimento (`x`, `y`, `offsetX` e `offsetY` em `EVENT_FRAME_SCALE`), não da leitura de uma linha só. A moldura da serpente tem um deslocamento horizontal por causa da cabeça.
