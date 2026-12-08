# UCL Immortals na AWS (DAD2026, projeto final, opção 01)

Segunda implantação do jogo UCL Immortals, independente da versão na Cloudflare, usando EC2, RDS, S3 e Lambda.

Equipe: José Ferreira Lessa (553886), Matheus Rocha Gomes da Silva (553496) e Francisco Vinicius Castro Silveira (553889), Engenharia de Computação, turma 01A. Disciplina: Desenvolvimento de Aplicações Distribuídas 2026.2, prof. Flávio Sousa.

Documentação completa em [docs/aws/DOCUMENTACAO.md](docs/aws/DOCUMENTACAO.md). Slides e proposta em [faculdade/](faculdade).

## Arquitetura

```
Navegador ──HTTPS/WSS──> CloudFront ──> Nginx (EC2) ──> Node.js (servidor do jogo, salas online em memória)
    │                      │                    │
    │ imagens (302)        │ estáticos          ├── RDS PostgreSQL (contas, histórico, checkpoints das salas)
    └──────> S3 (assets/)  └ dist/public        └── Lambda ucl-achievements (conquistas e eventos, lê e grava no RDS)

EventBridge (a cada 15 min) ──> Lambda ucl-scheduled ──> RDS (limpezas e avisos de eventos)
                                              └──> S3 (backups/): foto diária; a EC2 lê pelo SDK
```

- **CloudFront**: HTTPS com o certificado padrão `*.cloudfront.net` na frente da EC2 (sem domínio próprio). Endereço do jogo: https://dvptoerdv0uyu.cloudfront.net
- **EC2** (t3.small, Amazon Linux 2023): Nginx entrega o site, repassa `/api` e o WebSocket ao Node e redireciona as imagens para o S3. O Node roda as salas online (servidor autoritativo) e a API das contas.
- **RDS PostgreSQL 17**: contas, histórico, ranking, conquistas e o checkpoint de cada sala (a sala sobrevive a reinício do servidor).
- **S3**: `assets/` (imagens, leitura pública), `deploy/` (pacotes da EC2) e `backups/` (foto diária do jogo, escrita pela Lambda e lida pela EC2 pelo SDK), os dois privados.
- **Lambda** (Node.js 22, dentro da VPC): `ucl-achievements` calcula conquistas e objetivos de eventos ao fim de cada competição. `ucl-scheduled` roda o cron de 15 minutos do jogo, disparada pelo EventBridge, e grava uma vez por dia a foto do jogo (totais) no S3. Todas as competições guardam o relatório completo no banco, como no jogo original.

## Onde está o quê

| Pasta ou arquivo | Conteúdo |
|---|---|
| `server/node/migrate.ts` | Aplica ao subir as migrações do jogo que o RDS ainda não tem (`aws/migrations-pg/` guarda versões PostgreSQL) |
| `server/db/` | Camada que imita o D1 (Cloudflare) sobre PostgreSQL e tradutor de SQL |
| `server/node/` | Servidor Node (HTTP, WebSocket, cron) e shims dos Durable Objects |
| `server/post-competition.ts`, `server/scheduled.ts`, `server/backup.ts`, `server/aws/`, `lambda/` | Fim de competição, cron de 15 minutos, chamada das Lambdas |
| `lambda/` | Código das duas funções |
| `aws/schema.pg.sql`, `compat.pg.sql`, `triggers.pg.sql`, `runtime.pg.sql` | Esquema PostgreSQL, funções de compatibilidade, gatilhos, tabelas do servidor |
| `aws/deploy/` | Nginx, systemd e scripts de instalação e atualização da EC2 |
| `aws/scripts/` | Geradores (esquema, pacotes) e testes ao vivo (`live-check.mjs`) |
| `docs/aws/DOCUMENTACAO.md` | Documentação do projeto: arquitetura, transição, requisitos, custo e operação |
| `faculdade/` | Proposta e slides da apresentação |

## Comandos

```bash
pnpm install
pnpm test                      # testes (PostgreSQL em memória via PGlite, sem Docker)
pnpm aws:schema                # regera aws/schema.pg.sql a partir de migrations/
node aws/scripts/build-lambdas.mjs   # dist-lambda/*.zip
node aws/scripts/build-server.mjs    # dist-server/ (pacote da EC2)
npx tsx aws/scripts/live-check.mjs https://<cloudfront> <bucket>   # bateria completa na AWS
```

Nenhum segredo está no repositório: a senha do banco fica no SSM Parameter Store e a EC2 lê pela role.
