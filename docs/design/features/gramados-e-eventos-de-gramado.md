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
- Objetivo: vencer 10 partidas no Lendário ou acima por 5 gols de diferença ou mais (`legendaryRouts(10)`; metade da meta dos outros eventos de gramado, porque dura 3 dias).
- Recompensa: gramado `halloween`, só por evento.
- Visual (refeito em 2026-10-31 a pedido do usuário, que achou a primeira versão simples demais e pediu algo "mais temático, pensado e elaborado"): cemitério à noite. No gramado, só coisas suaves: teia de aranha no círculo central com uma aranha, teias nos quatro cantos e névoa baixa nas laterais. Fora das linhas: grade de ferro nos fundos, túmulos de formatos variados (lápide, cruz, obelisco, laje) com musgo, rachaduras, monte de terra e velas tremulando; lanternas de abóbora entalhadas e acesas nos quatro cantos; placas roxas alternando três cenas (lua cheia com morcegos, floresta morta com olhos piscando, fileira de abóboras). Luz: luar frio no canto de cima, roxo nos outros cantos, bordas escurecidas e neblina passando devagar; partículas: fogos-fátuos subindo e, de vez em quando, um morcego cruzando. Animações param com `prefers-reduced-motion`.
- É um evento avulso: o teste do calendário regular em `shared/game/events.test.ts` o exclui.
- Testes: `shared/game/events.test.ts` (janela e progresso) e `server/events.test.ts` (concessão única no servidor e janela encerrada).
