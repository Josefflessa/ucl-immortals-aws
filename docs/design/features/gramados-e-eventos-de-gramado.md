# Gramados e eventos de gramado

Gramado é o cosmético que muda o visual do campo ao vivo. A conta escolhe um; o motor da partida não muda.

## Onde está

- Catálogo vendável/concedível: `shared/game/pitchSkins.ts` (`PITCH_SKINS`; `shopPrice` = loja, `eventOnly` = só por evento). `classic` é o padrão e não é gravado.
- Visual: `client/src/components/game/pitch/pitchThemes.ts` (mesma chave), desenhado por `LivePitch.tsx` (`PitchEmblem`, `PitchMargin`, `PitchBoards`/`BoardMotif`, `PitchLight`) e `livePitch.css` (`live-pitch__light--*`, `live-pitch__particles--*`).
- Recompensa: um `GameEvent` com `rewardPitchKey` em `shared/game/events.ts`; `server/events.ts` (`syncEventRewards`) concede com `INSERT OR IGNORE INTO user_pitches`.
- Prévia: galeria `#lances` (todos os temas) e loja `PitchShop`.

## Catálogo

Para a lista atual, leia `PITCH_SKINS`. Em 2026-10-31:

| Chave | Nome | Origem |
| --- | --- | --- |
| `winter`, `varzea`, `beach`, `rain` | Inverno, Várzea, Praia, Chuva | Loja (500 moedas) |
| `champions-night` | Noite de Champions | Evento `gramado-noite-de-champions-2026` (24/10–6/11) |
| `immortal` | Imortal | Evento `gramado-imortal-2026` (11/11–24/11) |
| `carnival` | Carnaval | Evento `gramado-carnaval-2026` (29/11–12/12) |
| `halloween` | Halloween | Evento relâmpago `gramado-halloween-2026` |
| `agora` | Ágora | Panteão do Olimpo, 14 selos (2026-11-28). Lajes de mármore assentadas em fileiras (padrão `slabs`), anel de meandro no meio-campo (emblema `meander`), colunas atrás dos gols e oliveiras nos cantos (margem `colonnade`), placas com friso de meandro, luz de entardecer e poeira. |
| `valhalla` | Valhalla | Nível 30 da trilha Premium do passe da Temporada 1 (`shared/game/seasonPass.ts`). Piso de salão em losangos azul-petróleo (padrão `lozenge`), linhas de ouro, valknut com anéis no meio, cantos de entrelaçado (`inlay`), escudos nas placas, pedras de runa e braseiros atrás dos gols (chamas animadas), aurora fria e neve |

## Evento Halloween (2026)

- Janela: de 31/10/2026 00:00 até 5/11/2026 23:59:59, horário de Brasília (`[brasiliaMidnight(2026,10,31), brasiliaMidnight(2026,11,6))`). Depois disso, vai para "Encerrados" e competições novas não contam.
- Objetivo: vencer 20 partidas no Lendário ou acima por 5 gols de diferença ou mais (`legendaryRouts()`, a mesma meta dos outros eventos de gramado). Começou com 10 por durar só 3 dias; em 2026-10-31 o usuário pediu para subir para 20.
- Recompensa: gramado `halloween`, só por evento.
- Visual (refeito em 2026-10-31 a pedido do usuário, que achou a primeira versão simples demais e pediu algo "mais temático, pensado e elaborado"): cemitério à noite. No gramado, só coisas suaves: teia de aranha no círculo central com uma aranha, teias nos quatro cantos e névoa baixa nas laterais. Fora das linhas: grade de ferro nos fundos, túmulos de formatos variados (lápide, cruz, obelisco, laje) com musgo, rachaduras, monte de terra e velas tremulando; lanternas de abóbora entalhadas e acesas nos quatro cantos; placas roxas alternando três cenas (lua cheia com morcegos, floresta morta com olhos piscando, fileira de abóboras). Luz: luar frio no canto de cima, roxo nos outros cantos, bordas escurecidas e neblina passando devagar; partículas: fogos-fátuos subindo e, de vez em quando, um morcego cruzando. Animações param com `prefers-reduced-motion`.
- É um evento avulso: o teste do calendário regular em `shared/game/events.test.ts` o exclui.
- Testes: `shared/game/events.test.ts` (janela e progresso) e `server/events.test.ts` (concessão única no servidor e janela encerrada).

## Escolha do gramado na competição (2026-11-01)

- **Equipado na conta (2026-11-15):** o gramado deixou de ser escolhido numa etapa da competição (a fase `pitch` e `PitchPage` foram removidas). Equipa-se na aba **Cosméticos do Inventário** (`CosmeticsInventory`, seção Competição, Gramados), que lista o clássico (padrão de toda conta) e os que a conta tem, com a origem de cada um (`cosmeticInfo` em `shared/game/cosmeticOrigin.ts`). Um só equipado por vez, gravado em `user_album.pitch_key` (`equip-pitch`, `album.pitchKey` no cliente).
- **Solo:** ao iniciar o draft, `useStartDraft` copia `album.pitchKey` para o time (`SET_PITCH` e depois `START_DRAFT`, que grava `playerTeam.pitchKey`). O treino usa sempre o padrão. Saves antigos que pararam na fase `pitch` voltam na fase do treinador (reducer, `LOAD`). A partida usa o gramado do mandante.
- **Online:** a sala lê o gramado equipado ao conectar (`loadEquippedPitch` e `loadOwnedPitches` em `server/cloudflare-worker.ts`, para `RoomPlayerProfile.pitchKey` e `ownedPitchKeys`). `submit_setup` ainda leva `pitchKey`, que é o equipado que o cliente conhece (`album.pitchKey`). O servidor só o aceita se for o clássico ou estiver na lista de posse da sala, qualquer outro valor é ignorado e vale o que a sala já leu (só um tipo inválido gera erro). O draft congela em `player.profile.pitchKey`, e o time leva para a partida. Limite conhecido: quem equipa depois de entrar na sala e não manda `submit_setup` com a chave nova usa o da conexão, mas o cliente sempre manda o equipado.
- A Loja lista só os gramados vendidos (`shopPrice`), inclusive depois de comprados ("Usar em casa"). Prêmio de evento ou de temporada e o clássico não aparecem na Loja, só no Inventário (2026-11-17). O card do evento ainda pode equipar o gramado ganho.
