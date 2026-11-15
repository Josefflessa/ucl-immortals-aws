# Técnico Prime e separação do Estádio

## Resumo da decisão

O Técnico Prime é uma evolução individualizada por treinador. Ele amplia os
atributos de foco do bônus base e fortalece a habilidade especial do técnico. O
Estádio deixará de fazer parte dessa evolução e ficará responsável somente pela
vantagem de mando e pela sua própria progressão no projeto do clube.

## Objetivo

Fazer a evolução de 5 vitórias e 500 créditos valer a pena sem criar um bônus
genérico ou confundir o jogador sobre a origem dos efeitos. A separação também
deve funcionar de forma idêntica no solo e no online.

## Regras aprovadas

- O Técnico Prime exige 5 vitórias em partidas disputadas na campanha e custa 500 créditos.
  Conte vitórias da fase de liga e do mata-mata; em confrontos de duas pernas, cada
  perna é uma partida, e a vitória por pênaltis vale para quem venceu a disputa.
- A compra ocorre na fase da Loja e é validada pelo servidor no online.
- O efeito passa a valer nas partidas seguintes à compra.
- O bônus Prime acumula com os efeitos normais do técnico.
- Nenhum bônus do Estádio é ativado ou alterado pela compra do Técnico Prime.
- Em uma final neutra, o Técnico Prime continua funcionando; o Estádio não
  concede vantagem de mando.
- O Técnico Prime continua podendo usar foto, moldura e selo Prime próprios. A foto vem de `coachPrimePhotoUrl` (`shared/game/stadium.ts`), que cobre também Telê Santana, Wenger e Simeone, técnicos de evento sem estádio temático.

## Assinaturas Prime

Todos os técnicos dão +7 em cada um de dois atributos de foco a todo o elenco em qualquer partida. A habilidade
de cada técnico tem condição, alcance e força próprios. Os bônus em todos os atributos só aparecem para os
jogadores elegíveis quando a condição da habilidade é cumprida. No Prime, cada bônus base sobe +3 e a habilidade
fica mais forte. Os valores abaixo vêm do catálogo de técnicos (`COACHES` em `shared/game/gameData.ts`), que é a
fonte para motor e interface.

| Técnico | Bônus base | Habilidade normal | Habilidade Prime |
|---|---|---|---|
| Pep Guardiola | +7 em Passe e Visão (+10 Prime) | Com o placar empatado: elenco +5 em tudo | Com o placar empatado: elenco **+8 em tudo** |
| Jürgen Klopp | +7 em Ritmo e Físico (+10 Prime) | Depois de marcar: elenco +4 em tudo | Depois de marcar: elenco **+7 em tudo** |
| José Mourinho | +7 em Defesa e Visão (+10 Prime) | No mata-mata: defesa e goleiro +6 em tudo | No mata-mata: defesa e goleiro **+10 em tudo** |
| Carlo Ancelotti | +7 em Passe e Defesa (+10 Prime) | Mata-mata: elenco +3 em tudo, final +8 no total | Mata-mata: elenco **+5 em tudo**, final **+12** no total |
| Zinedine Zidane | +7 em Drible e Finalização (+10 Prime) | Ouro, Lendários e Imortais: +4 em tudo em todas as partidas | Ouro, Lendários e Imortais: **+7 em tudo** em todas as partidas |
| Sir Alex Ferguson | +7 em Finalização e Físico (+10 Prime) | Perdendo: elenco +5 em tudo | Perdendo: elenco **+9 em tudo** |
| Luis Enrique | +7 em Ritmo e Finalização (+10 Prime) | Vencendo: meias e atacantes +8 em tudo | Vencendo: meias e atacantes **+11 em tudo** |
| Telê Santana (evento) | +7 em Passe e Finalização (+10 Prime) | Depois de uma assistência: meias e atacantes +8 em tudo | Depois de uma assistência: meias e atacantes **+11 em tudo** |
| Arsène Wenger (evento) | +7 em Ritmo e Visão (+10 Prime) | Bronze e Prata: +5 em tudo em todas as partidas | Bronze e Prata: **+8 em tudo** em todas as partidas |
| Diego Simeone (evento) | +7 em Defesa e Físico (+10 Prime) | Vencendo: defesa e goleiro +7 em tudo | Vencendo: defesa e goleiro **+10 em tudo** |

O Prime preserva as condições e os jogadores afetados. Quando a habilidade ativa, ela se soma ao bônus base.

Além do bônus base e da habilidade, o Prime liga a **Assinatura** do técnico: um efeito que vale o tempo todo,
sem condição de placar ou fase, e que cresce com a composição do elenco (características especiais, raridade,
setor e reservas). Os valores e a medição de cada Assinatura estão em
[filosofia-nos-fortes.md](design/features/filosofia-nos-fortes.md).

## Estádio independente

O projeto Estádio será a única origem da vantagem de casa:

- nível 1: +3 em todos os atributos dos titulares mandantes;
- nível 2: +5;
- nível 3: +7;
- nível 4: +9;
- nível 5: +11 e desbloqueio da imagem especial do estádio.

O Estádio não receberá mais os bônus temáticos de clube/nação que pertenciam
ao antigo Estádio Prime do técnico. A imagem especial do nível 5 pode usar o
mesmo asset visual que antes representava o Estádio Prime.

## Interface

O modal de evolução exibirá somente:

- foto atual e foto Prime do técnico;
- nome da habilidade normal e da habilidade Prime;
- comparação objetiva do bônus base e da habilidade normal e Prime;
- condições de ativação;
- requisitos de 5 vitórias e 500 créditos;
- botões Cancelar e Confirmar.

Não serão exibidos estádio, vantagem em casa, clube temático, nação temática
ou qualquer outro efeito de mando nesse modal.

## Integração técnica

- `coachPrime` continuará sendo o marcador de evolução do técnico.
- A resolução de atributos receberá esse marcador para aplicar a assinatura
  Prime correspondente ao `coachId`.
- A resolução do estádio usará apenas `stadiumProjectLevel`.
- Solo e servidor online usarão a mesma função de modificadores.
- O servidor continuará validando fase, vitórias, saldo e estado Prime antes de
  descontar os créditos.
- A mudança não recalculará partidas já finalizadas.

## Casos de borda

- Técnico Prime nunca deve conceder bônus de mando em partida neutra.
- Técnico Prime não pode ser comprado duas vezes.
- Evoluir o Estádio não pode aumentar ou reduzir a assinatura do técnico.
- Evoluir o técnico não pode alterar o nível, a imagem ou os bônus do Estádio.
- Um técnico Prime deve continuar com sua assinatura mesmo quando atua como
  visitante.

## Testes obrigatórios

- Cada técnico normal e Prime produz os valores esperados.
- O Prime não chama nem ativa o estádio temático.
- Os níveis do Estádio permanecem +3/+5/+7/+9/+11.
- O Prime funciona em liga, mata-mata e final neutra conforme sua condição.
- Solo e online possuem o mesmo resultado para o mesmo estado.
- Compra inválida é recusada sem descontar créditos.
- Compra válida é idempotente e não pode ser duplicada por clique ou
  reconexão.

## Registro de decisões

1. **Assinatura individual por técnico** — escolhida para preservar identidade
   e tornar a evolução perceptível.
2. **Melhorar a habilidade existente** — escolhida para manter continuidade
   com o que o jogador já conhece, em vez de criar sete sistemas paralelos.
3. **Estádio totalmente separado** — escolhido para eliminar a sobreposição
   entre evolução do técnico e vantagem de mando.
4. **5 vitórias e 500 créditos** — o custo atual é 500;
   qualquer mudança futura deve ser deliberada.
