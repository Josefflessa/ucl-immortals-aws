# Ascensão dos Deuses (Panteão do Olimpo, 2º ato)

Estado: **implementada em 2026-12-04 (ainda sem commit)**: regras em `shared/game/panteao.ts` (`ascensaoGateOpen`, `ascensaoGoal`, `ascensaoProgress`) e `ascensaoCatalog.ts`, servidor em `server/panteao.ts` (`consecratePanteaoGod`, rota `POST /api/account/main-event/consecrate`), painel em `client/src/components/events/AscensaoPanel.tsx`. Nome, fundo de avatar e capa foram aprovados pelo usuário em 2026-12-04. Falta aprovar a animação das molduras por código. As artes dos 13 conjuntos estão aprovadas e no jogo (a galeria de prévia foi apagada em 2026-12-05). **As 13 molduras foram aprovadas pelo usuário em 2026-12-04** (Hermes, Poseidon e Hefesto regerados mais compactos, Atena e Prometeu só com o que passa da borda aproximado do anel). Motivo: as recompensas de selos e Domínios pagaram Ambrosia demais, os jogadores esgotaram a Loja e as dez cópias do Mbappé em pouco mais de uma semana e o evento vai até 1/1/2027. A Ascensão dá um destino à Ambrosia que sobrou e conteúdo para o resto do mês, sem pagar Ambrosia de volta. Prompts de arte: [ascensao-dos-deuses-prompts.md](ascensao-dos-deuses-prompts.md).

## Regras (decisões do usuário, 2026-12-04)

- **Trava global:** a Ascensão só começa quando a conta tem **Oferenda, Bênção e Ápice de todos os 13 deuses**. Nesse instante os 13 deuses abrem juntos e a conta grava `ascensionOpenedAt` (um número no estado do Panteão). Antes disso o templo mostra o degrau trancado com o que falta.
- **Prometeu ganha Ápice** (hoje não tem). Proposta: título no Imortal com **15 de 15 vitórias, nenhum gol sofrido e 160 gols ou mais** (o fogo roubado: campanha perfeita e esmagadora). Na produção, 4 de 46 competições do Imortal cumpriram isso (7 com 150, 0 com 170), então 160 sai em cerca de 1 a cada 11 competições para quem joga muito e 165 em cerca de 1 a cada 45. O Ápice é um feito de uma competição só, **sem Dobra** (as Dobras do deus do dia e do amuleto multiplicam só as somas). Valor e se a Dobra vale aqui ficam para o usuário confirmar.
- **A prova conta só depois que a Ascensão abre:** só entram competições concluídas depois de `ascensionOpenedAt`. Antes disso a prova nasceria feita.
- **Sem ondas:** todos os deuses ficam abertos juntos. Cada deus tem três níveis, em ordem (I, II, III), cada um com uma prova nova e um pagamento em Ambrosia.
- **Prêmio por nível (conjunto do deus):**

| Nível | Peça |
|---|---|
| I | estilo de nome (textura por IA e fonte do deus) |
| II | moldura de avatar (com o fundo de avatar do deus) |
| III | capa de perfil (arte parada, sem animação) e **tela de gol** do deus |

- **Sem Ambrosia de volta**, sem relicário, sem anel de doze deuses, sem efeito de conjunto completo e **sem capa animada** (cortados pelo usuário). As peças se misturam livremente no Personalizar.
- **Patrono:** a meta do nível no deus do patrono pede 30% menos (mesma regra das Oferendas e Bênçãos). Deus do dia e Progresso em Dobro multiplicam as provas somadas como as demais.
- Nome do pagamento: "Forja" colide com Hefesto, o usuário não gostou de "Consagrar" (2026-12-05), então o botão se chama **Ascender**, como a própria Ascensão (no código a ação segue como `consecrate`).

## O que o banco mostrou (leitura de 2026-12-04, só agregados)

- **Só 3 contas jogam o evento.** Saldos de Ambrosia: 21.205, 7.301 e 1.222. A primeira ganhou 37.855 e gastou 16.650 (330 sorteios no banner e 10 itens de loja), a segunda ganhou 20.901 e gastou 13.600, a terceira jogou uma competição.
- **Ritmo:** a conta mais ativa fez 35 competições do Imortal em 6 dias (cerca de 6 por dia, com dias de 2 a 10), a segunda 10 (cerca de 2 por dia).
- **Ápices viraram fáceis:** a mais ativa já fechou 12 dos 12 Ápices e a segunda 10, porque o deus do dia (2×) e o Progresso em Dobro (2×) multiplicam o pico. Zeus tem Ápice 22 e o recorde cru é 21 gols de longe, mas com 2× passa.
- **Os selos são o gargalo:** a mais ativa tem 5 Bênçãos, e as somas que faltam (Poseidon 61%, Atena 61%, Hermes 70%, Hefesto 76%, Zeus 84%) fecham em cerca de 4 dias nesse ritmo, com Atena (vitórias de virada, 0,26 por competição) como a mais lenta. A segunda conta tem 17% a 50% das Bênçãos e levaria semanas.
- **Consequência:** a Ascensão com a trava global abre em cerca de 4 dias para uma conta e para as outras só se jogarem bem mais. O desenho foi calibrado para a conta mais ativa, que é quem tem a Ambrosia sobrando.

## Metas e preços calibrados

Base: a conta mais ativa, a cerca de 6 competições por dia e com as Dobras dando em média 1,3× sobre a média crua. As metas dos três níveis equivalem a cerca de 15, 30 e 50 competições nesse ritmo (reduzidas em cerca de 25% e depois em mais 30%, a pedido do usuário em 2026-12-05, que achou as metas difíceis demais; rever com dados reais antes de reduzir de novo). Cada competição soma para todos os deuses ao mesmo tempo, então o tempo total é o do deus mais lento, e 100 competições cabem nos cerca de 23 dias que sobram quando a trava abre.

| Deus | Medida (a mesma de hoje) | Nível I | II | III |
|---|---|---|---|---|
| Zeus | gols de fora da área | 200 | 450 | 750 |
| Poseidon | gols de cabeça | 400 | 850 | 1.450 |
| Hades | títulos sofrendo até 3 gols | 15 | 30 | 40 |
| Atena | vitórias de virada | 6 | 12 | 18 |
| Ares | vitórias por 5 gols ou mais | 250 | 500 | 700 |
| Apolo | hat-tricks | 400 | 850 | 1.250 |
| Ártemis | gols de contra-ataque | 500 | 1.000 | 1.500 |
| Hermes | competições com 12 vitórias seguidas ou mais | 15 | 30 | 50 |
| Afrodite | partidas com 3 marcadores diferentes | 200 | 400 | 450 |
| Hefesto | gols de bola parada | 250 | 500 | 750 |
| Deméter | **campanhas perfeitas (15 vitórias seguidas)** | 6 | 12 | 18 |
| Dionísio | partidas com 3 assistências de um jogador | 100 | 200 | 250 |
| Prometeu | títulos no Imortal | 15 | 35 | 45 |

- **Teto (pedido do usuário, 2026-12-06):** a meta do nível III não passa de 1,5× a meta da Bênção do mesmo deus, arredondada para baixo em múltiplos de 5 ou 50. Afetou Hades, Ares, Apolo, Ártemis, Afrodite, Dionísio e Prometeu; Deméter fica de fora porque a medida é outra.
- Deméter muda a medida: "títulos seguidos" viraria loteria (com 83% de títulos, uma sequência de 30 sai em menos de 5% das tentativas), então a Ascensão dela conta campanhas perfeitas.
- Atena é a mais incerta (média de 0,26 vitórias de virada por competição): conferir depois de alguns dias de dados reais.
- **Preço de Ascender:** 500 (nível I), 800 (II) e 1.000 (III), ou seja, 2.300 por deus e **29.900 no total**. A conta mais ativa projeta cerca de 38 mil de Ambrosia até 31/12 (saldo de 21.205 mais cerca de 7 mil das Bênçãos e do Ápice de Prometeu que faltam e cerca de 10 mil das competições), então fecha tudo e ainda sobra para o banner. A segunda conta projeta cerca de 18 mil e precisaria escolher.
- Esses números partem de 3 contas e 46 competições. Reconferir no dia em que a trava abrir para a primeira conta e ajustar pelo catálogo (`shared/game/panteao.ts`).

## Arte (feita antes de abrir, por decisão do usuário)

13 conjuntos (os 12 deuses mais Prometeu), todos no estilo **"Ícones do Olimpo"** aprovado pelo usuário em 2026-12-04 (guache e folha de ouro, halo dourado com o símbolo do deus, deus pintado em destaque). Prompts no arquivo ao lado.

- **Estilo de nome:** textura por IA (receita de material existente), fonte do Google Fonts diferente por deus. O usuário aprova cada fonte e cada textura antes de ir para o catálogo.
- **Fundo do avatar e capa:** o próprio deus pintado. O fundo pertence à moldura (`FRAME_BACKGROUND_IMAGES`, 512 x 512). A capa é WebP 1200 x 840 e estática.
- **Moldura:** arte parada com relevo temático e um elemento gigante que rompe o aro. O usuário achou as primeiras grossas demais e pediu a **grossura padronizada, mantendo o estilo**. O gerador não segue medidas de espessura (o anel saiu de 7% a 13%), então a padronização é por código depois da geração: tirar a chave de cor, medir a abertura e o anel, escalar para a abertura padrão e remapear só a faixa do anel para a grossura padrão. Resultado: abertura de 520 px e anel de 75 px em todas (razão 0,145; a moldura de ouro atual tem 0,21). A tela de cada moldura cresce só o que o elemento gigante pede (768 a 912 px). No `EVENT_FRAME_SCALE`, a escala é `1,4 × abertura de referência / 520 × (tela / 768)`. Isso sobrepõe, a pedido do usuário, a regra da skill de cosméticos de não repetir o esqueleto numa temporada.
- A capa de Hefesto é uma oficina de autômatos para não repetir a capa **Forja de Hefesto** da loja (bigorna e lava).

## Animação das molduras por código (implementada em 2026-12-05, a aprovar na prévia)

O usuário recusou um efeito diferente por deus (2026-12-05) e pediu uma animação mais trabalhada e **igual para os treze**. A receita única fica em `ASCENSAO` (`frameFxThemes.ts`) e só a cor da luz muda com o deus: **só o reflexo de metal polido** (pedido do usuário, 2026-12-05: sem partículas, respiração da arte, aura, estrelas nem brilho giratório). Medido no desktop, o reflexo roda a 60 fps com 52 molduras (anima a máscara e repinta, em celular fraco não foi medido: se pesar, trocar por uma faixa movida com `transform`). O efeito só é montado quando o avatar tem 64 px ou mais (`MIN_FX_SIZE` em `AvatarFrame.tsx`), então listas, cabeçalho e a grade do Personalizar não pagam por ele.

**Foto de perfil:** as pinturas de `profile-backgrounds/ascensao/` são reenquadradas (2026-12-05) para o halo e o rosto ficarem no centro do círculo: antes a cabeça ficava alta e o meio do círculo caía no peito escuro. Se refizer uma pintura, centre o disco dourado no círculo.

## Tela de gol (pedido do usuário, 2026-12-05)

O nível III também dá a **tela de gol** do deus (`ascensao-<deus>`, `goalSkinStyles.tsx`), 13 no total, no mesmo estilo pintado. Cada uma tem arte de celular (2:3) e de PC (larga) em `client/public/goal-skins/ascensao-<deus>-{portrait,wide}.webp`. O esqueleto da GoalCelebration não muda, então a arte se adapta a ele: no celular o deus é pequeno e fica no alto (até cerca de 20% da altura) e o resto é um campo escuro e calmo, onde caem o título, as cartas e o selo. No PC o deus fica nas laterais e o miolo é calmo. O título usa a fonte e a textura do estilo de nome do deus (`titleRender`), com escala própria por deus para as fontes largas caberem. Custo: +1 gravação no nível III (a tela de gol entra no mesmo lote).

## Impacto técnico previsto (sem tocar no motor)

- `shared/game/panteao.ts`: Ápice de Prometeu, três níveis de Ascensão por deus e a trava global. `panteaoProgress` recebe `ascensionOpenedAt` e a prova só considera competições depois dele. A medida de Deméter na Ascensão é nova (campanhas perfeitas, usando `bestWinStreak` e `champion`).
- Servidor: gravar `ascensionOpenedAt` quando a trava fecha (uma vez) e debitar a Ambrosia ao ascender. Custo no D1 por nível: uma leitura do estado da conta e uma gravação em lote (estado mais débito). A prova é derivada das competições que o `syncPanteaoCredits` já lê, sem consulta nova.
- Catálogos: 39 peças em `nameStyles.ts`, `shared/game/events.ts` (molduras e `FRAME_BACKGROUND_IMAGES`) e `profileCovers.ts`, com origem em `cosmeticOrigin.ts`, e as texturas de nome em `client/public/name-styles/` (entram em `lib/screenArt.ts`).
- Telas: o degrau novo na coluna do deus (`PanteaoOverview`), igual no PC e no celular. O treino guiado não muda. Novidades entram em `shared/patchNotes.ts` com imagem.
