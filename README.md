# UCL Immortals na AWS

Projeto final de Desenvolvimento de Aplicações Distribuídas (DAD 2026.2, prof. Flávio Sousa), opção 01. É o jogo UCL Immortals (um simulador de campeonato de futebol que roda no navegador) implantado na AWS com EC2, RDS, S3 e Lambda.

Grupo: José Ferreira Lessa (553886), Matheus Rocha e Francisco Vinicius.

**Jogo no ar:** https://dvptoerdv0uyu.cloudfront.net

O jogo só responde com a EC2 e o RDS ligados. Se a página não abrir, os alunos ainda não ligaram a infraestrutura (ela é desligada fora dos testes para não gerar custo). A saúde do servidor está em `/healthz` (deve responder `ok`).

## Como usar o jogo

1. Abra o endereço acima, no PC ou no celular.
2. Crie uma conta (nome, e-mail e senha quaisquer, não há verificação por e-mail).
3. Escolha o modo **Solo** (contra bots), um treinador e uma formação.
4. Monte o time no draft escolhendo cartas de jogadores reais.
5. Jogue a fase de liga (8 rodadas) e depois o mata-mata. Dá para acelerar as partidas.
6. Para o modo online, crie uma sala numa aba e entre nela por outra aba (ou outro navegador) com uma segunda conta.

## Como testar o que a AWS faz

| Requisito do enunciado | Como ver funcionando |
|---|---|
| 1. EC2 e RDS | No console, `EC2` mostra a instância `ucl-immortals` e `RDS` mostra o banco `ucl-immortals-db` (PostgreSQL 17, sem acesso público). O jogo criando conta e salvando campanha usa os dois. |
| 2. Blob (S3) com SDK | No bucket `ucl-immortals-dad2026-798aa0`: `assets/` (imagens do jogo), `deploy/` e `backups/` (foto diária). Abra `/api/aws/backup/latest` no endereço do jogo: a EC2 lê pelo SDK a foto mais recente gravada no S3. |
| 3. Funções Lambda | `ucl-achievements` (conquistas, chamada pela EC2 ao fim de uma competição) e `ucl-scheduled` (disparada a cada 15 minutos pelo EventBridge). Os logs estão no CloudWatch, em `/aws/lambda/<nome>`. |

Região: **us-east-1 (N. Virgínia)**. Confira o seletor de região no canto do console, porque outras regiões aparecem vazias.

Teste rápido de ponta a ponta: crie uma conta, jogue uma campanha solo até o fim e, depois, veja no CloudWatch uma execução nova de `ucl-achievements`.

## Acesso à conta AWS (somente leitura)

O professor recebe um usuário IAM com a política `ReadOnlyAccess`, que permite ver tudo e não alterar nada. O usuário e a senha provisória são enviados em separado, não ficam no repositório. No primeiro acesso a AWS pede para trocar a senha.

## Documentação

- [docs-aws/DOCUMENTACAO.md](docs-aws/DOCUMENTACAO.md): explicação completa (arquitetura, fluxos, o que mudou do original, requisitos, segurança, custo, limitações e lições).
- [docs-aws/PLANO.md](docs-aws/PLANO.md): decisões, registro da implantação e resultados dos testes.
- [docs-aws/README.md](docs-aws/README.md): visão técnica e mapa das pastas.
- [docs-aws/slides/UCL-Immortals-AWS.pptx](docs-aws/slides/UCL-Immortals-AWS.pptx): slides da apresentação.

## Rodar os testes automáticos

```bash
pnpm install
pnpm test        # testes do jogo, com PostgreSQL em memória (PGlite), sem Docker
npx tsx aws/scripts/live-check.mjs https://dvptoerdv0uyu.cloudfront.net ucl-immortals-dad2026-798aa0
```

O `live-check` testa o sistema implantado pela internet (cria contas, joga campanhas e uma competição online com dois jogadores, confere Lambdas, cron e S3). Precisa de credenciais AWS no terminal e deixa contas de teste `live.*` no banco.

## Origem

O jogo original foi feito para Cloudflare (Workers, Durable Objects, D1). Esta versão troca essa plataforma pela AWS sem reescrever as regras: uma camada imita o D1 sobre o PostgreSQL e traduz o SQL na hora.
