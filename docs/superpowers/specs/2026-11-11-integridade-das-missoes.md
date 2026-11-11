# Integridade do mural de missões

## Escopo

- Avaliar cada partida encerrada pelo resultado real do confronto, inclusive prorrogação e disputa de pênaltis.
- Preservar progresso assinado da missão de saldo de gols ao salvar e normalizar o estado.
- Contar como banco apenas cartas disponíveis no início da partida.
- Impedir que novas ofertas coincidam com missões que continuam ativas após a rotação ou o reroll.
- Manter a química de missão vinculada ao snapshot de início da partida e o mesmo avaliador compartilhado em solo e online.

## Critérios de aceite

- Vitória por gol na prorrogação ou por pênaltis pode concluir missão compatível; a derrota por pênaltis não conta como vitória.
- Uma missão de saldo que atravessa progresso negativo mantém o valor ao normalizar; valores não finitos de saves não contaminam o progresso.
- Suspensos e lesionados no início não contam para quantidade, raridade ou característica do banco.
- Rotação e reroll continuam apresentando cinco opções distintas e não escondem uma missão ativa.
- Testes puros cobrem esses limites, o catálogo e as regras de química existentes permanecem válidos.
