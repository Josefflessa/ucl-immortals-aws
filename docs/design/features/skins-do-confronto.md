# Skins do Confronto (abertura da partida)

**Data:** 2026-11-21 · **Tamanho:** G (catálogo, posse, equipar, passe, mini-eventos, partida solo e online) · **Estado:** base implementada em 2026-11-21; Gigantes da Bota adicionados em 2026-11-23. Peças de arte geradas por IA e revisadas na prévia `#animacoes`.

O Confronto é a abertura de toda partida (escudos que se chocam, VS, geral, formação, técnico, e a subida dos escudos para o placar). Ver `docs/design/ANIMACOES.md` para a cena e a transição. As **skins** são um cosmético de competição, no mesmo desenho das skins de tela de gol: a conta ganha, guarda e equipa.

## Decisões do usuário

- **Cada lado usa a skin de quem joga nele.** A skin de cada time vale para a metade dele, ou a padrão se ele não tiver. **A ordem segue o placar: mandante à esquerda, visitante à direita** (não o meu time sempre à esquerda, pedido de 2026-11-21). O que fica no meio é fixo para todo mundo: a divisão reta na vertical, o VS (um círculo), o texto "APITO INICIAL", a entrada dos escudos, o tranco e os sons.
- **Onde se obtém (2026-11-21):** **Escudos de Valhalla** no passe da Temporada 1, trilha Premium, **nível 34** (metade para o fim). Cinco skins vieram da série inicial de mini-eventos, uma por semana aos sábados. Em 28/11, o mini-evento de escolha italiana começa junto ao evento Coliseu e segue até 12/12; oferece quatro opções de skin, uma para cada clube. As artes usam faixas alvinegras e a Mole Antonelliana (Juventus), vitrais góticos rossoneri (Milan), San Siro e serpente nerazzurra (Inter), e a baía de Nápoles, o Vesúvio e conchas (Napoli).
- **Onde se equipa:** Inventário, aba Cosméticos, seção Competição, aba **Aberturas** (junto de Gramados, Reações e Tela de gol).
- Sem mascote, sem emoji, sem placa preta atrás dos textos, sem bandeiras no fundo (recusados).

## Catálogo

`shared/game/clashSkins.ts` (chaves, nomes, origem) e o visual em `client/src/components/motion/clashSkins.ts` (mesmas chaves, e `classico` é a padrão que toda conta tem e nunca é guardada).

| Chave | Nome | Origem |
|---|---|---|
| `valhalla` | Escudos de Valhalla | Passe da Temporada 1, Premium, nível 34 |
| `neon` | Metrópole Neon | Mini-evento Confronto: Metrópole Neon, 21/11 a 28/11 |
| `coliseu` | Coliseu | Mini-evento Confronto: Coliseu, 28/11 a 5/12 |
| `sengoku` | Castelo Sengoku | Mini-evento Confronto: Castelo Sengoku, 5/12 a 12/12 |
| `egito` | Templo do Sol | Mini-evento Confronto: Templo do Sol, 12/12 a 19/12 |
| `atlantida` | Atlântida | Mini-evento Confronto: Atlântida, 19/12 a 26/12 |
| `titanomaquia` | Titanomaquia | Panteão do Olimpo, 20 selos (2026-11-28). Fundo simétrico com dois Titãs de pedra sustentando o entablamento, disco do Olimpo (safira) e dos Titãs (brasa, o mesmo desenho). Miolo de 74% do disco (ajustado a pedido do usuário depois de 63%). |
| `juventus` | Bianconeri | Mini-evento Gigantes da Bota, escolha Juventus |
| `milan` | Rossoneri | Mini-evento Gigantes da Bota, escolha Milan |
| `inter-milan` | Nerazzurri | Mini-evento Gigantes da Bota, escolha Inter |
| `napoli` | Partenopei | Mini-evento Gigantes da Bota, escolha Napoli |

Cada evento tem **7 dias** (de meia-noite de Brasília a meia-noite de Brasília), começa num **sábado**, e o seguinte começa quando ele termina. O primeiro começou em 21/11/2026, o dia do pedido. Metas (duas por evento, na faixa do Ouro, metade da dos eventos de 14 dias): Neon, 8 competições e 60 vitórias. Coliseu, 3 títulos e 250 gols. Sengoku, 5 semifinais e 250 gols. Templo do Sol, 3 títulos e 45 vitórias. Atlântida, 6 competições e 2 títulos. Metas de gols, vitórias e competições levam `unit` (Amuletos). Eventos em `shared/game/events.ts` (`rewardClashSkinKey`), fora do calendário regular (o teste do calendário os exclui e `events.test.ts` tem a série).

### Gigantes da Bota (2026-11-28 a 2026-12-12)

Um único evento de escolha oferece quatro clubes italianos: Juventus, Milan, Inter e Napoli. A escolha é definitiva. A missão de cada opção é vencer 10 competições no Lendário ou acima com o escudo do clube escolhido. Ao completar, o servidor concede somente a skin correspondente por `user_clash_skins`; sincronizações repetidas não duplicam a posse. As skins se chamam Bianconeri, Rossoneri, Nerazzurri e Partenopei. A arte usa referências arquitetônicas e as paletas dos clubes, sem reproduzir seus logotipos.

O fluxo usa `EventChoice.rewardClashSkinKey` e o cartão de escolha existente (`ChoiceEventCard`), que também serve às escolhas de cartas Únicas. O cartão nasce recolhido, como os outros eventos. Cada opção abre a prévia real do Confronto em tela cheia, no mesmo palco da prévia do passe e do Panteão (`PassRewardPreview`: coluna de até 720px, escala 0,78 da altura da tela, título com o nome da skin e subtítulo “Abertura da partida · evento”), com os botões das quatro skins no alto; nomes e escudos identificam os clubes italianos da amostra, ambientada na Fase de Liga. O cabeçalho tem uma faixa própria fora da área rolável. A escolha definitiva segue pela confirmação existente. A concessão continua baseada no histórico de competições no servidor e usa a consulta de posse de skins já existente.

## Regras do disco (escudo de arte), pedidos do usuário em 2026-11-21

- **Centro liso e concêntrico:** o miolo é uma face lisa única, no centro exato do disco, sem círculo fino, anel interno ou contorno. Na revisão de 2026-11-23, a face dos quatro pares italianos e do Templo do Sol foi padronizada em 77% do canvas para encaixar melhor o escudo; as outras skins mantêm a arte e a escala já existentes. Juventus usa um cinza oliva-bronze para dar contraste ao escudo preto e harmonizar com o fundo; os demais continuam escuros. O disco é só o aro temático e o miolo liso; pontinhos só junto ao aro. O aro italiano também perdeu margens transparentes para ocupar o mesmo diâmetro visível das skins antigas; o tamanho CSS continua 164 px.
- **Sem pétalas grandes, sem aro trançado fora do Valhalla** (a referência de estilo vaza, ver a skill `ucl-immortals-imagegen`).
- **Cor por posição, não por dono:** esquerda (`palette.mine`) e direita (`palette.theirs`). Cada skin tem o seu par: Clássico dourado e vermelho, Valhalla ouro e prata azulada, Coliseu dourado e vermelho, Sengoku vermelho e prata, Templo do Sol dourado e turquesa, Neon rosa e ciano, **Atlântida azul-turquesa (meu) e coral (adversário), invertido a pedido do usuário**. Ao trocar o disco de lado, troque `-mine`/`-theirs` e a paleta juntos.

## Dados e servidor

- **Migration `0065_clash_skins.sql`:** tabela `user_clash_skins` (`user_id`, `skin_key`, `event_id`, `unlocked_at`) e coluna `profiles.clash_skin_key` (NULL = a padrão).
- **Concessão:** evento, em `syncEventRewards` (`server/events.ts`, `INSERT OR IGNORE`, uma vez por conta). Passe, em `server/season-pass.ts` (tabela de destinos por tipo de cosmético, mesma proteção de reclamação única). `loadOwnedClashSkins` lê as skins da conta.
- **Equipar:** `PATCH` do perfil com `clashSkinKey`. O servidor recusa chave inexistente ou que a conta não tem (`clash_skin_not_owned`, 403). `GET /api/account/appearance` devolve `clashSkins`.
- **Origem e nome:** `shared/game/cosmeticOrigin.ts` (tipo `clash-skin`, rótulo "Abertura da partida", equipa no Inventário). O teste cobre todos os catálogos.
- **Passe:** `PassCosmeticKind` ganhou `clash-skin`, e `client/src/components/season/PassRewardArt.tsx` e `PassRewardPreview.tsx` mostram a miniatura e a pré-visualização.
- **Partida online:** a skin equipada é congelada no time quando a sala monta o draft (`Team.clashSkinKey` e `profile.clashSkinKey`, três pontos em `server/handlers.ts` e `server/cloudflare-worker.ts`), como o gramado e a tela de gol. Quem assiste vê a skin de cada time. **Solo:** a do jogador vem da conta, o bot usa a padrão.

## Cliente

- Inventário, `CosmeticsInventory.tsx`: aba Aberturas com a Padrão e as que a conta tem, modal com a abertura tocando (`ClashSkinShowcase`, palco fixo reduzido por inteiro para caber) e botão Equipar. Nomes aparecem inteiros no cartão (até duas linhas).
- Cartão do mini-evento: `ClashSkinRewardEventCard` em `components/account/GameEvents.tsx` (miniatura, desafios, "Usar nas partidas").
- Partida: `MatchSimPage.tsx` escolhe a skin de cada lado por `clashSkinKeyOfTeam` (`components/game/match/clashIntro.ts`, testada).
- **Pré-carga:** `warmClashSkin` (`lib/appPrefetch.ts`, chamada em `App.tsx`) aquece a arte da skin equipada em tempo ocioso. A da abertura também é pedida ao abrir a tela da partida.
- Atalho em Novidades: `inventario-aberturas`.

## Custo no D1

- `syncEventRewards`: **+1 leitura** (`user_clash_skins` por conta, no máximo 10 linhas após Gigantes da Bota) dentro do `Promise.all` que já existia, e 1 gravação por skin ganha (uma vez na vida da conta). Gigantes da Bota reutiliza essa leitura e a mesma gravação idempotente.
- `GET /appearance`: +1 leitura de no máximo 10 linhas. Equipar: +1 leitura de posse (só ao trocar de skin) e a coluna nova já está na gravação do perfil que existia. Carregar a conta: 0 leituras a mais (a coluna vem na mesma linha de `profiles`).
- Passe: 1 gravação a mais ao reclamar o nível 34, dentro do lote que já existia.
- Partida: nenhuma leitura nem gravação (a skin vem na conta e no time que já viajam).

## Pendências e limites

- Arte: as sete skins originais e as quatro italianas têm quatro arquivos cada (dois discos e papel de parede em retrato e paisagem). Os fundos italianos usam cenas ilustradas que identificam cada clube por paleta, arquitetura e símbolos visuais, sem logotipos. Os arquivos ficam em `client/public/clash/` e carregam quando a skin é pré-visualizada ou usada.
- A skin do adversário só vale online se a sala for criada depois desta mudança (a skin entra no time no draft). Salas já em andamento usam a padrão.
- Não testado com dois jogadores reais online.
