# Último time (atalho para o draft)

**Data:** 2026-11-22 · **Tamanho:** M · **Estado:** implementado, sem commit · **Pedido do usuário:** a cada competição nova o jogador refaz nome, escudo, técnico e formação. Queria um jeito de ir logo ao draft.

## Decisão

Sem tela de "presets" para gerenciar. O jogo **lembra o último time** da conta e oferece repeti-lo.

- Cada competição iniciada grava nome, escudo, técnico e formação na conta.
- A tela **Nome e escudo** mostra uma **faixa compacta** (cerca de 84 px) **fixa embaixo, dentro da barra de ações**, logo acima de Voltar e Escolher treinador, com escudo, nome, técnico e formação do último time. **Jogar** vai direto ao draft e o **lápis** preenche nome e escudo e segue o fluxo normal, com técnico e formação já escolhidos. A primeira versão era um cartão alto no topo que empurrava o formulário para baixo, e a segunda uma faixa no topo, e o usuário reprovou as duas (2026-11-22): o lugar certo é embaixo, fixo.
- Sem conta não há partida, então o time vive só na conta (nada de `localStorage`).
- Dificuldade e formato continuam como estão, antes da faixa. Mudam mais de partida para partida.

Fica de fora por ora: times com nome e várias vagas. Só vale se virar hábito alternar entre estilos.

## Regras

Código: [shared/game/lastTeam.ts](../../../shared/game/lastTeam.ts), faixa em [LastTeamCard.tsx](../../../client/src/components/game/crest/LastTeamCard.tsx), integração em `CrestPage.tsx` e gravação em `contexts/game/useStartDraft.ts`.

- **Duas memórias separadas:** `official` (competição normal) e `custom` (Modo Personalizado). Um modelo restrito não apaga o time de uso diário. A faixa do Personalizado diz "Seu último time no modo personalizado".
- **Quando a faixa aparece:** conta logada, fora do treino, depois de a conta carregar o que liberou (escudos de seleção, técnicos de evento) e enquanto o nome do time ainda está vazio. Ao tocar no lápis, voltar de outra etapa ou digitar, a faixa some.
- **Quando grava:** ao confirmar a formação, ou ao tocar em Jogar na faixa. Só envia se algo mudou em relação ao salvo. O treino nunca grava.
- **Regras do modelo e da conta** (resolvidas em `resolveLastTeam`):
  - escudo que as regras ou a conta não permitem mais vira "sem escudo", porque é só visual, e o time continua valendo;
  - técnico (de evento sem posse, ou fora da lista do modelo) ou formação bloqueados: **a faixa não aparece** (decisão do usuário, 2026-11-22: sem aviso nem botão de etapa);
  - o reducer e o servidor (`submit_setup`) continuam validando tudo. A faixa é só atalho.
- **Online:** usa o mesmo `submit_setup`. Depois do atalho o jogador já está pronto, então a tela de escudo mostra a espera pelos demais, como a de formação faz no fluxo normal.

## Persistência e custo no D1

- Migração `0066_profile_last_team.sql`: coluna `profiles.last_team` (JSON `{ official?, custom? }`, ou NULL).
- **Leitura:** nenhuma a mais. A coluna vem na mesma linha de perfil lida no login e na autenticação (`ACCOUNT_SELECT`).
- **Escrita:** uma por competição iniciada, só quando o time mudou (`PUT /api/account/last-team`). O servidor valida nome (2 a 20), técnico, formação e escudo contra os catálogos e descarta o pedido igual ao salvo sem gravar.

## Atenções fixas

- **PC e celular:** os dois. Mesmo componente, dentro do `FixedActionBar` (primeira linha, `flex-wrap`), limitado a `max-w-xl` no PC. A página ganha folga embaixo (`pb-56` celular, `pb-60` PC) só quando a faixa aparece.
- **Guia:** o treino não mostra a faixa (`state.tutorial`), então o localizador `crest-identity` continua valendo. A faixa usa `Panel`, não casa com os seletores do treino.
- **Novidades:** item na versão da semana em `shared/patchNotes.ts`.

## Critérios de aceite

1. Com um time salvo, abrir a tela de escudo mostra a faixa, e Jogar abre o draft com o técnico e a formação certos.
2. O lápis preenche nome e escudo e a tela do técnico abre já com o técnico salvo.
3. No Personalizado, a faixa usa a memória própria e some quando as regras bloqueiam o técnico ou a formação salvos.
4. Sem conta, no treino ou sem time salvo, nada muda na tela.
5. Nenhuma competição regrava o time quando nada mudou.

Testes: [lastTeam.test.ts](../../../shared/game/lastTeam.test.ts).
