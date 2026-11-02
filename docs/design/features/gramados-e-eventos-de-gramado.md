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

## Evento Halloween (2026)

- Janela: de 31/10/2026 00:00 até 2/11/2026 23:59:59, horário de Brasília (`[brasiliaMidnight(2026,10,31), brasiliaMidnight(2026,11,3))`). Depois disso, vai para "Encerrados" e competições novas não contam.
- Objetivo: vencer 20 partidas no Lendário ou acima por 5 gols de diferença ou mais (`legendaryRouts()`, a mesma meta dos outros eventos de gramado). Começou com 10 por durar só 3 dias; em 2026-10-31 o usuário pediu para subir para 20.
- Recompensa: gramado `halloween`, só por evento.
- Visual (refeito em 2026-10-31 a pedido do usuário, que achou a primeira versão simples demais e pediu algo "mais temático, pensado e elaborado"): cemitério à noite. No gramado, só coisas suaves: teia de aranha no círculo central com uma aranha, teias nos quatro cantos e névoa baixa nas laterais. Fora das linhas: grade de ferro nos fundos, túmulos de formatos variados (lápide, cruz, obelisco, laje) com musgo, rachaduras, monte de terra e velas tremulando; lanternas de abóbora entalhadas e acesas nos quatro cantos; placas roxas alternando três cenas (lua cheia com morcegos, floresta morta com olhos piscando, fileira de abóboras). Luz: luar frio no canto de cima, roxo nos outros cantos, bordas escurecidas e neblina passando devagar; partículas: fogos-fátuos subindo e, de vez em quando, um morcego cruzando. Animações param com `prefers-reduced-motion`.
- É um evento avulso: o teste do calendário regular em `shared/game/events.test.ts` o exclui.
- Testes: `shared/game/events.test.ts` (janela e progresso) e `server/events.test.ts` (concessão única no servidor e janela encerrada).

## Escolha do gramado na competição (2026-11-01)

- O gramado deixou de ser um item do Personalizar do perfil: cada competição escolhe o seu numa etapa **antes do draft** (`client/src/pages/PitchPage.tsx`, fase `pitch`). Ela faz parte da identidade do clube: a ordem é Escudo → Gramado → Treinador → Formação → draft. No escudo, o botão vira "Escolher gramado".
- **Quem vê:** a etapa só aparece para quem tem algum gramado além do clássico (`useHasPitchChoice`). Para os demais, o escudo vai direto ao treinador.
- **Valor inicial:** a etapa começa no último gramado escolhido (`user_album.pitch_key`). Ao seguir para o treinador, a escolha é gravada como a última (`equip-pitch`). A grade tem 2 colunas no celular.
- **Solo:** a escolha vai para o time (`playerTeam.pitchKey`, no `START_DRAFT`). A partida usa o gramado do mandante. Saves antigos sem `pitchKey` usam o último escolhido.
- **Online:** `submit_setup` leva `pitchKey`. O servidor aceita o clássico ou um gramado da lista que a sala carregou ao entrar (`RoomPlayerProfile.ownedPitchKeys`, de `loadOwnedPitches`). A escolha vai para `player.profile.pitchKey`, que o draft congela no time. Teste: `server/game-runtime.test.ts` ("takes the pitch chosen before the draft…").
- A Loja e o card do evento ainda podem marcar um gramado como o último escolhido ("Usar em casa"). Isso define o valor inicial da próxima competição.
