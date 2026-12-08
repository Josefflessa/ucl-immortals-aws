# Plano de implantação do UCL Immortals na AWS (DAD2026, Parte 2)

Equipe: José Ferreira Lessa (553886), Matheus Rocha Gomes da Silva (553496) e Francisco Vinicius Castro Silveira (553889), Engenharia de Computação, turma 01A. Este plano vive só nesta cópia do repositório (sem remote). O jogo original em `ucl-immortals` não é tocado.

## 1. Mapa de acoplamento (confirmado no código)

O que prende o servidor à Cloudflare:

| Ponto | Onde | Tamanho | Troca na AWS |
|---|---|---|---|
| D1 (`env.DB.prepare().bind().run/first/all`, `batch`) | 21 arquivos de `server/` fora dos testes, em torno de 340 chamadas `.prepare(` | grande | Camada `D1Compat` sobre PostgreSQL (`pg`) |
| Uso de `meta.changes` | `cloudflare-worker.ts` e `account-api.ts` | pequeno | A camada devolve `meta.changes` a partir de `rowCount` |
| Dialeto SQLite | 39 `INSERT OR IGNORE`, 3 `INSERT OR REPLACE`, 38 `ON CONFLICT` (compatível), 26 `json_extract`, 6 `json_each`, 1 `GROUP_CONCAT`, `json_valid/json_type/json_set/json_remove`, `datetime('now')` | médio | Tradutor de SQL na camada, mais reescrita manual dos trechos de JSON |
| Migrações | 60 arquivos em `migrations/`, 64 `CREATE TABLE`, alguns com `PRAGMA`, `ALTER ... DROP`, `TRIGGER` | médio | Esquema único `aws/schema.sql` convertido (tipos, `AUTOINCREMENT`, booleanos) |
| Durable Object `GameRoom` | `cloudflare-worker.ts` (linhas ~240 a 1480): hibernação, `state.storage` (gzip em chunks), `setAlarm`, `acceptWebSocket`, `getWebSockets` | o maior risco | Classe `Room` em memória, um mapa `código → Room`, `setTimeout` no lugar de alarme, snapshot opcional no Postgres |
| Durable Object `RoomDirectory` | mesmo arquivo (~linhas 240 a 300): reserva de código de sala com TTL | pequeno | Mapa em memória com TTL (ou tabela) |
| `WebSocketPair` / `acceptWebSocket` | `cloudflare-worker.ts:592` | pequeno | Pacote `ws` do Node, mesmo protocolo de `shared/realtime-protocol.ts` |
| `env.ASSETS.fetch` (site e imagens) | `cloudflare-worker.ts:1516` | pequeno | Nginx serve `dist/public`, imagens vêm do S3 |
| `scheduled()` (cron de 15 min: limpar mensagens, expirar trocas, push) | `cloudflare-worker.ts:1518` | pequeno | `setInterval` no Node ou cron do systemd |
| Web Push (`@block65/webcrypto-web-push`) | `push.ts`, `scheduled-push.ts` | pequeno | Roda em Node 24 sem mudança. Opcional na entrega |

O que já ajuda:

- A lógica das salas está em `handlers.ts` (4,2 mil linhas) atrás da interface `RealtimeSocket/RealtimeServer` (`server/realtime.ts`). Ela não depende da Cloudflare. O cliente usa WebSocket nativo (`client/src/lib/realtimeSocket.ts`), então o Node com `ws` encaixa.
- Os testes já usam um "D1 falso" sobre `node:sqlite` (`social.test.ts`, `album.test.ts` e outros). Essa mesma interface é o alvo da nossa camada, então dá para rodar a suíte contra o Postgres com poucas mudanças.
- O jogo original chegou a arquivar o relatório das competições além das 20 mais recentes (`competition-history-retention.ts`). Esse arquivamento foi descartado por ele em 20/11/2026 e o fork AWS o acompanhou em 05/12/2026 (seção 11): hoje toda competição guarda o relatório completo no banco.
- Cliente e `shared/` não dependem da plataforma. Imagens são referenciadas por caminho relativo (`/players/...`, `/crests/...`, `/cards/...` e outros), então basta um prefixo configurável (variável de ambiente no build).

O Docker Desktop estava desligado e não é necessário: os testes locais usam PGlite (PostgreSQL real em WebAssembly, devDependency). Só o RDS usa o driver `pg`. Node é 24.13.

## 2. Arquitetura alvo

Navegador → Nginx (EC2) → Node (Fastify ou Express + `ws`) → RDS PostgreSQL.
Imagens: navegador → S3 direto (CORS liberado para o domínio do site).
Fim de competição: Node → `lambda.invoke` (SDK) → Lambda `ucl-achievements` (lê e grava no RDS, devolve o desbloqueado).
Manutenção a cada 15 minutos: EventBridge → Lambda `ucl-scheduled` (limpezas no RDS e avisos de push dos eventos).

## 3. Etapas

Cada etapa termina com algo testável. As etapas 1 e 2 são locais e não gastam nada na AWS.

### Etapa 0. Preparação (local)
- Entrega: pasta `aws/` com `package.json` próprio ou scripts na raiz, `docker-compose.yml` com Postgres 16 para testes, `.env.example` sem segredos.
- Teste: `docker compose up -d` e conexão com `pg`.

### Etapa 1. Camada de banco D1 sobre PostgreSQL
- Entrega: `server/db/pg-d1.ts` que expõe `prepare().bind().run/first/all` e `batch` (transação com rollback), traduz `?` para `$n`, `INSERT OR IGNORE` para `ON CONFLICT DO NOTHING`, `INSERT OR REPLACE` para upsert pela chave primária, `datetime('now')`, `GROUP_CONCAT` para `string_agg`, funções JSON, booleanos. Mais `aws/schema.sql` único gerado das 60 migrações.
- Decisões de dialeto: guardar JSON em colunas `TEXT` (como hoje) e usar `::jsonb` só nas consultas que usam `json_extract/json_each/json_valid`. Isso evita mexer no código que faz `JSON.parse` das colunas.
- Teste: (a) script que aplica o esquema num Postgres vazio, (b) rodar a suíte existente trocando o D1 falso do `node:sqlite` pela camada pg (`pnpm test` em modo Postgres), (c) comparar resultados SQLite × Postgres nas consultas mais pesadas (histórico, ranking, conquistas).
- Risco: as 26 `json_extract` e as consultas com `json_valid/json_type/json_set` (retenção e histórico) pedem reescrita à mão. É o ponto que mais demora.

### Etapa 2. Servidor Node com salas em memória
- Entrega: `aws/server/index.ts` (HTTP + `ws`), `Room` que substitui o Durable Object `GameRoom` reaproveitando `handlers.ts` sem mudança, diretório de salas com reserva e TTL, timers com `setTimeout`, rota `/api/realtime` e `/api/realtime/room-code`, `handleAccountRequest` chamado com o `env.DB` da etapa 1, e o cron de 15 minutos em `setInterval`. O `Env` vira um objeto montado a partir de variáveis de ambiente.
- Decisão a tomar: salvar snapshot da sala no Postgres. Recomendação: sim, em tabela `room_snapshots(code, json gzip, updated_at)` gravada a cada ação confirmada, para a sala sobreviver a reinício do Node. É a versão simples do `state.storage` atual. Se faltar tempo, deixar para depois e aceitar que reinício derruba as salas.
- Teste: servidor local com Vite apontando para a API, duas abas na mesma sala, partida solo e online completas, derrubar e reabrir uma conexão.

### Etapa 3. Lambdas
- 3a. Conquistas e eventos: pacote com `achievements.ts`, `events.ts` e dependências de `shared/`, usando `pg` (a mesma camada). Entrada: `userId`. Saída: lista de conquistas e recompensas desbloqueadas. O Node chama com `InvokeCommand` síncrono e mostra na tela de fim de competição.
- 3b. (Plano original, descartado em 05/12/2026: arquivar no S3 as competições além das 20 mais recentes. O jogo deixou de arquivar; ver seção 11.) No lugar entrou o cron de 15 minutos na Lambda `ucl-scheduled`, disparada pelo EventBridge.
- Rede: Lambda na VPC para alcançar o RDS perde internet. Precisa de endpoint de gateway do S3 (gratuito). Para a EC2 chamar a Lambda e a Lambda não chamar nada externo, não é preciso NAT. Evitar NAT (cobra por hora).
- IAM: se a conta for de laboratório, só existe a `LabRole`, então as funções usam essa role e não dá para criar roles novas. Ajustar na hora.
- Teste: invocar cada Lambda localmente com evento de teste contra o Postgres do Docker (antes de publicar), depois `aws lambda invoke` na AWS.

### Etapa 4. S3 e imagens
- Entrega: bucket de imagens com `aws s3 sync client/public` (~3.900 arquivos, ~91 MB), CORS, política de leitura pública só para esse prefixo (ou CloudFront, se sobrar tempo), variável `VITE_ASSET_BASE_URL` usada no cliente. Bucket separado (ou prefixo privado) para o arquivo de competições.
- Teste: abrir o site e ver no painel de rede as imagens vindo do domínio do S3.

### Etapa 5. EC2, Nginx e RDS
- Entrega: RDS PostgreSQL (db.t4g.micro ou equivalente do nível gratuito), EC2 (t3.micro ou similar) com Node 24, Nginx (estáticos de `dist/public`, `proxy_pass` para o Node, cabeçalhos `Upgrade/Connection` para WebSocket), serviço no systemd, security groups (EC2 aceita 80/443, RDS só aceita a EC2).
- HTTPS só se houver domínio. Sem domínio, HTTP no IP público basta para a demonstração.
- Teste: jogo completo pelo IP da EC2, duas pessoas em sala online, conquista aparecendo no fim, abrir competição antiga vinda do S3.

### Etapa 6. Fechamento
- Evidências para a entrega: prints do console (EC2, RDS, S3, Lambdas), `curl` e logs, diagrama final, roteiro de demonstração.
- Desligar tudo depois (RDS e EC2 geram custo).

## 4. Ordem e esforço relativo

1 (alto) → 2 (alto) → 3 (médio) → 4 (baixo) → 5 (médio) → 6 (baixo). As etapas 1 a 3 podem ser quase inteiras validadas localmente, o que deixa o gasto na AWS para o final.

## 5. Dependências em aberto

- Enunciado e data da Parte 2 (define o escopo mínimo e o que dá para cortar).
- Tipo de conta AWS (laboratório ou pessoal), que decide IAM, regiões e custo.
- Login válido na AWS CLI (`aws login`).
- Se há domínio para HTTPS.

## 6. Regras deste trabalho

- Nada é criado na AWS sem confirmação prévia (RDS, EC2, NAT, Lambdas, buckets).
- Nenhum segredo (senhas, chaves, tokens) em arquivos ou no chat. Usar variáveis de ambiente e `.env` fora do git.
- Sem remote nesta cópia e nenhuma escrita em `C:\Users\josel\Downloads\ucl-immortals`.

## 7. Andamento

### Etapa 1: concluída localmente (35 testes passando, `tsc` limpo)
Sem Docker e sem AWS. O esquema final tem 56 tabelas e 34 índices.

Arquivos novos:
- `aws/scripts/build-pg-schema.mjs` gera `aws/schema.pg.sql`: aplica as 60 migrações num SQLite em memória e converte o DDL final (INTEGER vira BIGINT porque há datas em milissegundos, REAL, BLOB, ordem por dependência).
- `aws/triggers.pg.sql` (4 gatilhos reescritos em plpgsql) e `aws/compat.pg.sql` (json_extract, json_valid, json_type, json_set, json_remove, json_each_compat, changes()).
- `server/db/sql-translate.ts` (tradutor SQLite para PostgreSQL), `server/db/pg-d1.ts` (interface D1, batch em transação, `meta.changes`), `server/db/pg-driver.ts` (pool `pg`, BIGINT e numeric voltam como número).
- Testes em `server/db/`: `sql-compat.test.ts` analisa (PREPARE) todo SQL estático de `server/*.ts` no Postgres, `pg-behavior.test.ts` roda syncAchievements, checkpoint, retenção e gatilho de verdade, `pg-d1.test.ts` cobre o tradutor e a camada.

Diferenças de dialeto tratadas: placeholders, OR IGNORE e OR REPLACE, ON CONFLICT com colunas sem prefixo, MIN e MAX de vários argumentos, `changes()` entre instruções de um batch, IS e IS NOT, CROSS JOIN com ON, INDEXED BY, LIMIT -1, ORDER BY rowid (vira ctid), GROUP_CONCAT, funções json.

Pendências conhecidas:
- Consultas com SQL montado dinamicamente (trechos com interpolação) não entram na análise estática e serão validadas no uso real, na etapa 2.
- `CAST(real AS INTEGER)` arredonda no Postgres e trunca no SQLite.
- Os testes antigos continuam rodando contra SQLite (não foram alterados).

### Etapa 2: concluída localmente (servidor Node, 210 testes de `server/` passando, `tsc` limpo)
Em vez de reescrever os Durable Objects, o servidor Node reaproveita `cloudflare-worker.ts` sem mudança, com shims das poucas APIs da Cloudflare. Assim a lógica das salas (fila serial, transações de mensagens, checkpoints, timers) continua exatamente a que já roda hoje.

- `server/node/cf-shim.ts`: `WebSocketPair` e `Response` com status 101, storage chave-valor do objeto (memória ou PostgreSQL), alarmes, `DurableObjectNamespace` (uma instância por código, recriada do banco), descarte de salas ociosas.
- `server/node/host.ts`: HTTP e WebSocket (`ws`), `/healthz`, cron de 15 minutos em `setInterval`, estáticos opcionais (`STATIC_DIR`), `bootstrapDatabase` (cria esquema em banco vazio).
- `server/node/main.ts`: ponto de entrada (`pnpm aws:start`), configurado por variáveis de ambiente (`DATABASE_URL`, `PGSSL`, `PORT`, `HOST`, `DB_AUTO_MIGRATE`).
- `aws/runtime.pg.sql`: tabelas `do_storage` e `do_alarms`. O checkpoint de cada sala vai para o PostgreSQL, então a sala sobrevive a reinício do Node (decisão tomada: sim).
- Mudança no jogo: `account-api.ts` aceita `ALLOW_INSECURE_COOKIES=1` (cookie sem `Secure`) para a demonstração em HTTP no IP da EC2, e reconhece o erro de duplicidade do PostgreSQL.
- Testes (`server/node/host.test.ts`): servidor real com dois clientes WebSocket (criar sala, entrar, ping), conta (cadastro, login, cookie, senha errada), reinício com sala recuperada do banco, cron.

Pendências: testar o jogo completo no navegador contra este servidor (próximo passo local), e limpar linhas antigas de `do_storage`.

### Etapa 3: código das Lambdas concluído localmente (218 testes de `server/` passando, `tsc` limpo)
Nenhuma função foi criada na AWS ainda. O que existe:

- `server/post-competition.ts`: o que acontece ao fim de uma competição (avaliar créditos de eventos, conquistas e objetivos de eventos). Roda local por padrão (igual à Cloudflare) ou via Lambda quando configurado. Os três pontos de gravação (solo, online e duplicado) agora chamam essa interface em `account-api.ts` e `competition-persistence.ts`.
- `lambda/achievements/handler.ts`: lê o histórico no RDS, avalia, grava e devolve o desbloqueado (a tela de fim de competição mostra o resultado). `lambda/scheduled/handler.ts`: o cron de 15 minutos (`server/scheduled.ts`), disparado pelo EventBridge.
- `server/aws/lambda-invoker.ts`: a EC2 chama a Lambda de conquistas (`InvokeCommand`, resposta síncrona). Se a Lambda falhar, usa o código local, então gravar a competição não depende da Lambda.
- `aws/scripts/build-lambdas.mjs` (`dist-lambda/*.zip`, ~265 KB cada, SDK da AWS fica fora porque o runtime Node.js 22 já traz). Variáveis do servidor: `LAMBDA_ACHIEVEMENTS`, `AWS_REGION`. Variáveis das Lambdas: `DATABASE_URL`, `PGSSL`.

Testes (`server/aws/aws.test.ts`): handler de conquistas e do cron no PostgreSQL, Lambda com o SDK simulado, fallback local.

Notas para criar os recursos (ainda sem custo):
- Rede: Lambda na VPC para alcançar o RDS, com a mesma VPC da EC2. A EC2 chama a Lambda pela internet da própria EC2 (Internet Gateway), então não exige endpoint da Lambda.
- Segurança: o grupo da Lambda entra no grupo do RDS (porta 5432). A role da EC2 precisa de `lambda:InvokeFunction` na função de conquistas. A role das Lambdas precisa só das permissões de VPC (`AWSLambdaVPCAccessExecutionRole`).
- Segredo do banco: a senha do RDS vai em variável de ambiente da função (ou Secrets Manager, se sobrar tempo), nunca no repositório.

## 8. Custos previstos (estimativas, us-east-1, preços sob demanda; conferir no console antes de criar)

Situação da conta (consulta só de leitura): plano gratuito ativo com cerca de US$ 100 em créditos, válidos até 27/03/2027. Região padrão `us-east-1`, VPC padrão existente, nenhum recurso criado (sem EC2, RDS, buckets, funções, NAT ou IP elástico).

| Recurso | Configuração | Custo mensal ligado 24h |
|---|---|---|
| EC2 | t3.micro, disco gp3 de 20 GB | cerca de US$ 9 |
| IPv4 público da EC2 | 1 endereço | cerca de US$ 3,65 |
| RDS PostgreSQL | db.t4g.micro, Single-AZ, 20 GB gp3, sem acesso público | cerca de US$ 14 |
| Lambda (2 funções) | na VPC, uso mínimo | US$ 0 (dentro da cota gratuita) |
| S3 | cerca de 91 MB de imagens mais os arquivos de competições | menos de US$ 0,10 |
| Endpoint de gateway do S3 | para a Lambda alcançar o S3 | US$ 0 |
| CloudWatch Logs | logs pequenos | menos de US$ 1 |
| **Total** | | **cerca de US$ 27 a 30 por mês** |

Evitado de propósito: NAT Gateway (cerca de US$ 32 por mês), Multi-AZ no RDS, Elastic Load Balancer (cerca de US$ 16 por mês), CloudFront e domínio com HTTPS (a demonstração roda em HTTP no IP da EC2).

Estratégia para gastar pouco:
1. Criar em fases e só o que for testado naquela fase (S3 primeiro, quase de graça, depois RDS, Lambdas e EC2).
2. Fora das sessões de teste, parar a EC2 e o RDS (RDS parado volta sozinho depois de 7 dias).
3. Estimativa até a apresentação de 09/12: cerca de US$ 25, bem abaixo dos créditos.
4. Orçamento (AWS Budgets) com alerta, para nada fugir do previsto.
5. Depois da apresentação e da nota, apagar tudo (RDS com snapshot final opcional, EC2, bucket, funções, endpoint, grupos de segurança).

## 9. Registro da implantação na AWS

### Fase 1 (feita): bucket S3 das imagens
- Bucket `ucl-immortals-dad2026-798aa0` em `us-east-1`, criptografia padrão AES-256. Sem versionamento.
- Acesso público só de leitura em `assets/*` (política do bucket). O prefixo `deploy/` (pacotes da EC2) continua privado: acesso externo dá 403.
- CORS liberado para GET e HEAD (fontes e áudio).
- `aws s3 sync client/public s3://ucl-immortals-dad2026-798aa0/assets` enviou 3.920 objetos (cerca de 80 MB), sem `_headers`, `sw.js`, `manifest.webmanifest` e `dev-preview/`. Cache de 1 dia.
- Verificado por `curl`: imagem responde 200 com `Access-Control-Allow-Origin`, `deploy/` responde 403.
- Como o navegador usa as imagens: o código do jogo referencia caminhos absolutos (`/players/...`, `/crests/...`) em muitos arquivos. Em vez de mexer neles, o Nginx da EC2 responderá a essas rotas com um redirecionamento (302 com `Cache-Control`) para `https://ucl-immortals-dad2026-798aa0.s3.amazonaws.com/assets/...`, e o navegador baixa a imagem direto do S3.

### Fases 2 a 4 (feitas): RDS, roles, Lambdas, EC2 e Nginx
> Registro de 15/11/2026. O arquivamento no S3 citado neste registro e na seção 10 foi removido em 05/12/2026 (seção 11).

Tudo em `us-east-1`, VPC padrão. Endereço da demonstração (IP público da EC2, muda se a instância for parada e religada): http://54.90.238.134/

Recursos criados:
- RDS PostgreSQL 17.11, `ucl-immortals-db` (db.t4g.micro, 20 GB gp3 criptografado, Single-AZ, sem acesso público, backup de 1 dia). Banco `ucl`, usuário `ucladmin`.
- EC2 `ucl-immortals-app` (t3.micro, Amazon Linux 2023, disco de 20 GB criptografado, IMDSv2 obrigatório). Nginx na porta 80 (site, API, WebSocket e redirecionamento das imagens para o S3) e Node 22 sob systemd (`ucl-immortals`).
- Lambdas `ucl-achievements` e `ucl-scheduled` (Node.js 22, 256 MB, 60 s, dentro da VPC). Na primeira implantação a segunda era a `ucl-archive`, trocada em 05/12/2026.
- Grupos de segurança: `ucl-app-sg` (porta 80 aberta), `ucl-db-sg` (5432 só para os grupos da EC2 e das Lambdas), `ucl-lambda-sg`. Sem porta 22: o acesso à EC2 é por SSM Session Manager.
- Roles: `ucl-ec2-role` (SSM, invocar `ucl-achievements`, ler `deploy/` do bucket, ler `/ucl-immortals/*` do SSM) com o perfil `ucl-ec2-profile`, e `ucl-lambda-role` (só o acesso à VPC).
- Endpoint de gateway do S3 na VPC (gratuito), sem NAT.
- Segredos: a senha do banco e a URL de conexão ficam no SSM Parameter Store como SecureString (`/ucl-immortals/db-password` e `/ucl-immortals/database-url`). A EC2 lê o valor ao iniciar. As Lambdas recebem a URL como variável de ambiente da função.

Como atualizar o jogo na EC2 sem recriar nada:
```
pnpm build && node aws/scripts/build-server.mjs     # gera dist/public e dist-server/
tar -czf dist-pkg/server.tgz -C dist-server .       # e public.tgz sem as pastas de imagem
aws s3 cp dist-pkg/server.tgz s3://ucl-immortals-dad2026-798aa0/deploy/server.tgz
aws ssm send-command --document-name AWS-RunShellScript --instance-ids <id> --parameters 'commands=["/opt/ucl/update.sh"]'
```

Validado na AWS de ponta a ponta:
- Site e rota do SPA respondem 200. A imagem `/crests/...` sai do Nginx com 302 e é baixada do S3 (200, 5 KB). No navegador, as imagens e as fontes carregam e nenhuma fonte falhou.
- Cadastro, login (cookie sem `Secure` por causa do HTTP) e `/api/auth/me` funcionam, gravando no RDS. O esquema foi criado sozinho no primeiro boot (`DB_AUTO_MIGRATE`).
- WebSocket pelo Nginx: sala criada, segundo jogador entra e o primeiro vê a entrada.
- Lambdas dentro da VPC: `ucl-achievements` leu o RDS e devolveu os estados dos eventos, `ucl-archive` rodou no RDS. Com 22 competições de teste do usuário `demo.dad`, a Lambda enviou as 2 mais antigas ao S3 (`archive/<usuário>/demo-1.json.gz`, privado: acesso público dá 403) e as removeu do banco. A rota `GET /api/account/history/demo-2/archive` da EC2 buscou o registro no S3 pelo SDK. Uma competição não arquivada responde 404.

Ajustes feitos durante a implantação:
- A Lambda deve ser empacotada com `tar.exe` (bsdtar); `Compress-Archive` gravava barras invertidas e a função não achava `index.mjs`.
- A role da EC2 ganhou `s3:ListBucket` com prefixo `archive/`, senão uma chave ausente voltava 403 em vez de 404. A rota agora só vai ao S3 se o relatório estiver marcado como arquivado.

Dados de teste para limpar antes da apresentação, se quiser: usuário `demo.dad` e suas competições `demo-*` no RDS.

## 10. Bateria de testes ao vivo (15/11/2026)

> Registro histórico. A bateria atual (seção 11) não confere mais arquivamento e confere o cron.

Script: `npx tsx aws/scripts/live-check.mjs https://<cloudfront> <bucket>` (usa `aws/scripts/online-driver.mjs`, que joga uma competição online inteira por WebSocket). Cria usuários `live.*`, confere tudo e imprime o resumo.

Resultado da segunda rodada: 49 de 49 verificações OK (as 2 que apareceram como falha eram um erro do próprio script ao somar páginas do CloudWatch, conferido à mão: 26 execuções de `ucl-achievements` e 27 de `ucl-archive` nos 9 minutos da rodada, todas chamadas pela EC2, sem nenhum plano B local nos logs).

O que foi conferido:
- Site, SPA, saúde com consulta ao RDS, 81 imagens e sons de 30 pastas (Nginx 302 e S3 200), CORS, `archive/` e `deploy/` privados.
- Contas: cadastro, duplicado, senha fraca, login, sessão, logout, senha errada. 26 rotas de leitura sem erro 5xx.
- Escritas e social: perfil, campanha solo salva com dados binários (BYTEA), presença, heartbeat, recompensa diária, pedido e aceite de amizade, chat, leitura.
- 23 campanhas solo: 12 conquistas devolvidas pela Lambda na primeira, gravação repetida idempotente, 3 antigas arquivadas e 20 completas no banco, 3 objetos no S3, EC2 busca no S3 pelo SDK, competição recente dá 404, arquivo de outro usuário dá 404.
- Competição online completa pelo Nginx (lobby, setup, draft, revisão, liga, mata-mata, relatório) com 2 jogadores com conta, gravada no RDS nas duas contas, ranking atualizado.

Problema encontrado e corrigido pela bateria: com a EC2 de 1 GB o Node estourou o heap numa partida online e foi reiniciado. Correção: EC2 t3.small (2 GB), swap de 2 GB, `--max-old-space-size=1400`, e IP elástico fixo (54.243.127.247). Depois disso: 0 reinícios, swap quase sem uso.

Observações: partidas online ficam mais lentas na t3.small do que no PC (o servidor registra "operação lenta" em ações de simulação de rodada, sem causar erro). O jogador automático levou 260 s na AWS contra cerca de 80 s local. Os usuários de teste (`live.*` e `demo.dad`) e os arquivos deles no S3 foram apagados ao final.

### Correção: moldura das cartas (CORS) em 15/11/2026
Sintoma: o fundo e o recorte das cartas não carregavam no navegador. Causa: o jogo usa `/cards/card-frame.webp` como máscara CSS (`mask-image`) e `fetch()` para sons e músicas, que o navegador lê em modo CORS. Como o Nginx respondia com um redirecionamento para o S3 e a mesma URL também é pré-carregada sem CORS, o cache do navegador reaproveitava a resposta sem o cabeçalho `Access-Control-Allow-Origin` e o console mostrava "blocked by CORS policy". Correção: para `/cards/card-frame.webp`, `/sounds/` e `/music/` o Nginx agora busca no S3 e entrega do mesmo domínio (com cache local). As demais imagens continuam saindo direto do S3 por redirecionamento. Quem já abriu o jogo antes precisa recarregar sem cache (Ctrl+F5), porque o navegador guardou o redirecionamento antigo por até 24 horas.

### HTTPS pelo CloudFront (15/11/2026)
Motivo: por HTTP no IP o navegador não oferece `crypto.randomUUID` (só existe em página segura) e o jogo dava "TypeError: crypto.randomUUID is not a function". Service worker (PWA) também exige HTTPS.

Solução: distribuição CloudFront `ETN78OURP7CI` com o certificado padrão `*.cloudfront.net`, sem domínio próprio. Endereço do jogo: **https://dvptoerdv0uyu.cloudfront.net**.
- Origem: o nome DNS público da EC2 (`ec2-54-243-127-247.compute-1.amazonaws.com`), HTTP na porta 80, timeout de leitura de 60 s.
- Comportamento padrão: sem cache, repassa cookies, cabeçalhos e WebSocket (política de origem AllViewer), todos os métodos, HTTP redireciona para HTTPS. `/assets/*` usa cache (arquivos com hash no nome).
- Custo: dentro da cota gratuita do CloudFront para a demonstração.
- O endereço antigo `http://54.243.127.247` continua respondendo, mas quebra o jogo (sem HTTPS). Usar sempre o do CloudFront.

## 11. Atualização do conteúdo do jogo (05/12/2026)

O fork AWS foi feito a partir do ucl-immortals em 15/11/2026 (commit `f6cd020`). O original recebeu mais de 100 commits (álbum, amuletos, Panteão, competições personalizadas, rivalidade e outros, com as migrações `0060` a `0071`). A atualização foi um merge de `ucl-immortals/master` na branch `atualiza-conteudo-ucl-immortals`.

**Merge.** Cinco conflitos (`.gitignore`, `pnpm-lock.yaml`, `HistorySection.tsx`, `account-api.ts`, `competition-persistence.ts`), resolvidos mantendo o código novo do jogo e reaplicando a camada AWS por cima (Lambdas de fim de competição, arquivo no S3, rota de competição antiga). O original removeu `competition-history-retention.ts`; o fork o mantém porque o S3 e a Lambda `ucl-archive` dependem dele.

**Migrações no RDS.** O esquema só era aplicado em banco vazio, então o RDS existente não receberia as migrações novas. O novo `server/node/migrate.ts` aplica ao subir (`DB_AUTO_MIGRATE=1`), em transação e uma vez cada, as migrações de `migrations/` ainda não registradas na tabela `aws_migrations`, traduzidas para PostgreSQL. Um banco anterior ao executor é tratado como estando na `0059`. A `0068` usa a versão PostgreSQL em `aws/migrations-pg/` (o SQLite aceita `ELSE 0` num CASE booleano, o PostgreSQL não). Os testes em `server/node/migrate.test.ts` conferem que o banco migrado fica com as mesmas colunas do esquema final e que as migrações `0060` e `0068` deixam os dados idênticos no PostgreSQL e no SQLite.

**Compatibilidade encontrada pelos testes e pela bateria ao vivo.**
- Tradutor de SQL: `unixepoch()`, `SUM(a = b)` e `COALESCE(json_extract(...), n)` com qualquer `n` numérico (dava erro 500 em `/api/account/main-event`).
- Funções JSON (`aws/compat.pg.sql`): caminhos com chave entre aspas, `json_type(x)` sem caminho, `json_remove` com vários caminhos, `json_set` com número e nomes de tipo do `json_each`.
- O teste `sql-compat` passou a expandir os placeholders dinâmicos e agora confere o SQL de `main-events.ts`.
- Pacote da EC2: os scripts saíam com CRLF quando gerados no Windows e a EC2 não os executava. O build converte para LF (`.gitattributes` e `build-server.mjs`). `start.sh` ganhou `AWS_MIGRATIONS_DIR=/opt/ucl/migrations`.
- O jogador automático do teste ao vivo trata a regra nova de titular indisponível (contratação emergencial). `live-check.mjs` roda com `npx tsx`.

**Implantação.** Snapshot manual do RDS (`ucl-immortals-pre-atualizacao-2026-12-05`), `s3 sync --size-only` dos assets novos, pacotes `server.tgz` e `public.tgz` no S3, `update.sh` na EC2 por SSM (12 migrações aplicadas no boot) e as duas Lambdas atualizadas.

**Resultado ao vivo (CloudFront): 49 de 49 verificações OK em 250 s**, com as rotas de leitura da conta, 23 campanhas solo chamando as Lambdas, arquivo no S3 e uma competição online completa com 2 jogadores. Os dados de teste (usuários `live.*`, salas, arquivos no S3) foram apagados ao final. Os 40 arquivos de teste de `server/` passam. As duas falhas em `shared/game/ruleset` ocorrem igual no ucl-immortals original.

### Revisão das Lambdas e remoção do arquivamento (05/12/2026)

**Arquivamento removido.** O ucl-immortals original deixou de arquivar o relatório das competições antigas em 20/11/2026 (`docs/architecture/d1-usage.md` do jogo): cada competição guarda o detalhe para sempre, cerca de 14 KB, e a rotina de retenção custava mais leituras e gravações do que economizava. O fork tinha restaurado esse código no merge, o que o afastava do jogo e apagaria o relatório das competições novas além da 20ª. Saíram a Lambda `ucl-archive`, `server/competition-archive.ts`, `server/aws/s3-archive.ts`, `server/competition-history-retention.ts`, a rota `/api/account/history/:id/archive`, o trecho do `HistorySection.tsx` (volta a ser idêntico ao do jogo), o prefixo `archive/` do S3, as permissões dele nas duas roles e a dependência `@aws-sdk/client-s3`.

**O que é Lambda e por quê.**

| Função | Disparo | Motivo |
|---|---|---|
| `ucl-achievements` | A EC2 chama ao fim de cada competição (síncrono, com plano B local se falhar) | Avaliação pesada (varre os relatórios do jogador) e o resultado aparece na tela de fim de competição |
| `ucl-scheduled` | EventBridge, regra `ucl-scheduled-15min` (`rate(15 minutes)`) | O cron de 15 minutos do jogo (apaga mensagens de amigos, expira trocas e limpa limites de login vencidos, dispara os avisos de push de eventos) deixa de depender da EC2 estar de pé. A mesma Lambda grava a foto diária no S3 (abaixo) |

Ficam na EC2, de propósito: partidas online (WebSocket e salas em memória exigem conexão contínua) e a API de contas, loja e álbum (muitas rotas ligadas à camada D1 sobre PostgreSQL, sem ganho em virar função).

**Cron.** `server/scheduled.ts` (`runScheduledTasks`) concentra as limpezas e os avisos; o Worker da Cloudflare, o processo Node (testes) e a Lambda chamam a mesma função. Na EC2, `start.sh` define `CRON_IN_PROCESS=0` e o `setInterval` fica desligado. Se uma execução falhar, o EventBridge repete e a próxima roda em 15 minutos: tudo é idempotente. Push só envia se `VAPID_*` estiverem definidos na função; hoje não estão, então só as limpezas rodam.

**Foto diária no S3 (Blob com SDK).** Sem o arquivamento, o jogo deixou de gravar e ler o S3 pelo SDK em tempo de execução, o que o enunciado pede. A `ucl-scheduled` passou a gravar, uma vez por dia (UTC), `backups/AAAA-MM-DD.json` com **só totais, sem dado de jogador**: usuários, competições por modo, títulos, vitórias e gols (`server/backup.ts`). Como o cron roda a cada 15 minutos, cada execução faz um `HeadObject` e só o primeiro do dia grava. A EC2 lê a foto mais recente pelo SDK em `GET /api/aws/backup/latest` (`server/aws/s3-backup.ts`, rota no `host.ts`, só existe com `BACKUP_BUCKET`). Custo: 3 leituras agregadas no banco por dia, cerca de 130 bytes no S3 por dia, expiração em 30 dias por regra de ciclo de vida do bucket. O prefixo `backups/` é privado. As permissões: a Lambda grava e lê `backups/*` e lista o prefixo (sem `ListBucket` o S3 responde 403 em vez de 404 para um arquivo que ainda não existe, e o `HeadObject` falhava); a EC2 lê `backups/*` e lista o prefixo. É um uso de operação, não de regra do jogo: o RDS já tem backup automático próprio.

**Infraestrutura.** Função `ucl-scheduled` na mesma VPC, sub-redes, grupo de segurança e role de `ucl-achievements`; regra do EventBridge com permissão `lambda:InvokeFunction` para `events.amazonaws.com`; `ucl-ec2-role` só invoca `ucl-achievements`; `ucl-lambda-role` ficou só com a política de VPC. `live-check.mjs` passou a conferir a regra, o alvo, uma invocação sem erro e o disparo recente, e a lista de 23 competições completas (sem `snapshotArchived`).

**Resultado ao vivo depois da revisão: 48 de 48 verificações OK em 230 s.** A bateria agora confere o cron (regra do EventBridge ativa, alvo correto, invocação sem erro, disparo registrado na métrica do próprio EventBridge) e a foto diária (arquivo do dia no S3, prefixo `backups/` privado, EC2 lendo pelo SDK). Duas rodadas intermediárias falharam por causa do próprio script, não do sistema: um contador de logs do CloudWatch que lia só a primeira página e o jogador automático, que contava como erro uma contratação emergencial recusada por estado já alterado. `ucl-archive` e o prefixo `archive/` foram apagados da AWS.

**Slides.** Refeitos do zero em 07/12/2026 (12 slides, `docs-aws/slides/UCL-Immortals-AWS.pptx`): aplicação e público, tecnologias e bibliotecas, arquitetura e uso da nuvem, um slide por requisito da Parte 2, adaptação do banco e roteiro da demonstração. As notas de cada slide têm o texto de apoio para a fala. O gerador dos slides não faz parte do repositório: ajustes são feitos direto no PowerPoint.


### Atualização de conteúdo de 07/12/2026

Merge de 567 commits novos do jogo original (leilão online, modo personalizado com sobrevivência e pausa tática, Time dos Sonhos, X1, Mercado com vendedores, Álbum com páginas). Como a limpeza do histórico (remoção de `.claude/` e `.agents/`) mudou os hashes, o merge foi feito com `git merge-recursive 4c72320d -- HEAD upstream/master` e gravado como commit de um pai só. Na próxima atualização, use a mesma base: o último commit do jogo incorporado, hoje `42135ffb`.

Só houve duas migrações novas (`0072_profile_dream_team`, `0073_panteao_maradona_sticker`), aplicadas pelo executor no próximo start do servidor. `aws/schema.pg.sql` foi regerado (nova coluna `profiles.dream_team`). Os testes de banco, Node e AWS passaram (59). Publicado em 07/12/2026: imagens no S3, pacotes em `deploy/`, `update.sh` na EC2 (migrações 0072 e 0073 aplicadas no boot) e as duas Lambdas atualizadas. A bateria ao vivo deu 47 de 48 e a única falha foi a contagem de logs da `ucl-achievements` (22 em vez de 23, atraso do CloudWatch): a métrica `Invocations` do CloudWatch mostra 23 chamadas, 0 erros e nenhum plano B local.
