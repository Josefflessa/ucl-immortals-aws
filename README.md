# UCL Immortals na AWS

Projeto final de Desenvolvimento de Aplicações Distribuídas (DAD 2026.2, prof. Flávio Sousa), opção 01. É o jogo UCL Immortals, que rodava na Cloudflare, rodando agora na AWS com EC2, RDS, S3 e Lambda.

Equipe: José Ferreira Lessa (553886), Matheus Rocha Gomes da Silva (553496) e Francisco Vinicius Castro Silveira (553889), Engenharia de Computação, turma 01A.

Jogo: https://dvptoerdv0uyu.cloudfront.net (só responde com a EC2 e o RDS ligados)

Documentação completa em [docs/aws/DOCUMENTACAO.md](docs/aws/DOCUMENTACAO.md). Proposta e slides em [faculdade/](faculdade).

## Arquitetura

```
Navegador ──HTTPS/WSS──> CloudFront ──> Nginx (EC2) ──> Node.js (servidor do jogo, salas em memória)
    │                                                        │
    │ imagens                                                ├── RDS PostgreSQL (contas, histórico, checkpoints das salas)
    └──────> S3 (assets/)                                    └── Lambda ucl-achievements (conquistas e eventos)

EventBridge (a cada 15 min) ──> Lambda ucl-scheduled ──> RDS (limpezas e avisos de evento)
                                                  └──> S3 (backups/): foto diária, lida pela EC2 com o SDK
```

- **CloudFront:** HTTPS na frente da EC2, com o certificado padrão `*.cloudfront.net`.
- **EC2** (t3.small, Amazon Linux 2023): o Nginx serve o site, repassa `/api` e o WebSocket ao Node e redireciona as imagens para o S3. O Node roda as salas online e a API de contas.
- **RDS PostgreSQL 17:** contas, histórico, ranking, conquistas e o checkpoint de cada sala.
- **S3:** `assets/` (imagens, leitura pública), `deploy/` (pacotes da EC2) e `backups/` (foto diária). `deploy/` e `backups/` são privados.
- **Lambda** (Node.js 22, dentro da VPC): `ucl-achievements` calcula conquistas e objetivos de evento no fim de cada competição. `ucl-scheduled` roda o cron de 15 minutos e grava a foto diária no S3.

## Pastas

| Pasta ou arquivo | Conteúdo |
|---|---|
| `server/db/` | Camada que imita o D1 sobre PostgreSQL e o tradutor de SQL |
| `server/node/` | Servidor Node (HTTP, WebSocket, cron), substitutos dos Durable Objects e o executor de migrações (`migrate.ts`) |
| `server/post-competition.ts`, `server/scheduled.ts`, `server/backup.ts`, `server/aws/` | Fim de competição, cron, foto diária e chamadas às Lambdas |
| `lambda/` | Código das duas funções |
| `aws/` | Esquema PostgreSQL (`schema.pg.sql`, `compat.pg.sql`, `triggers.pg.sql`, `runtime.pg.sql`), migrações em PostgreSQL, scripts de instalação da EC2 (`deploy/`) e scripts de build e teste (`scripts/`) |
| `docs/aws/` | Documentação do trabalho |
| `faculdade/` | Proposta e slides |

O resto (`client/`, `shared/`, `migrations/`) é o jogo original.

## Comandos

```bash
pnpm install
pnpm test                                                          # testes, com PostgreSQL em memória (PGlite), sem Docker
pnpm aws:schema                                                    # regera aws/schema.pg.sql a partir de migrations/
node aws/scripts/build-lambdas.mjs                                 # gera dist-lambda/*.zip
node aws/scripts/build-server.mjs                                  # gera dist-server/, o pacote da EC2
npx tsx aws/scripts/live-check.mjs https://<cloudfront> <bucket>   # bateria de testes no sistema implantado
```

Nenhum segredo está no repositório. A senha do banco fica no Parameter Store e a EC2 lê pela role.
