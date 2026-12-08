# UCL Immortals na AWS: documentação do trabalho

Equipe: José Ferreira Lessa (553886), Matheus Rocha Gomes da Silva (553496) e Francisco Vinicius Castro Silveira (553889), Engenharia de Computação, turma 01A. Disciplina DAD2026, Partes 2 e 3.

Este documento explica o que o projeto é, como ele funciona na AWS, como o jogo foi levado da plataforma original para a nuvem, o que foi preciso adaptar e se tudo o que o enunciado pede está atendido.

## 1. O que é o projeto

O UCL Immortals é um jogo de futebol que roda no navegador. A pessoa escolhe um treinador e uma formação, monta o time num draft de cartas de jogadores reais e disputa um campeonato inteiro, com fase de liga e mata-mata contra 35 times. Dá para jogar sozinho contra bots ou online, numa sala com outra pessoa. Em volta disso há contas, álbum de cartas, conquistas, eventos, amizades, ranking e histórico de competições. O catálogo tem 3.207 cartas.

O público é quem gosta de futebol e de jogos de montar e colecionar times, principalmente em grupos de amigos, no celular ou no computador.

O jogo já existia e rodava na Cloudflare (Workers, Durable Objects e banco D1). O trabalho desta disciplina foi colocá-lo na AWS sem reescrever as regras: levar o servidor, o banco e os arquivos estáticos para serviços da AWS e usar uma parte serverless de verdade. As regras da partida, que são a maior parte do código, ficam em `shared/` e rodam nos dois ambientes.

## 2. Como o jogo funciona por dentro

Para entender a adaptação é preciso conhecer as peças do jogo.

**Site.** É uma aplicação React feita com Vite e TypeScript, estilizada com Tailwind. O navegador baixa o site e fala com o servidor por HTTP (contas, loja, histórico) e por WebSocket (as salas online).

**Servidor.** TypeScript. O trecho que recebe as requisições é um único Worker com duas peças ligadas a ele: a sala de jogo (`GameRoom`) e o diretório de salas. Cada sala online mantém na memória o estado da competição, processa as ações dos jogadores em fila, controla os tempos (por exemplo, o prazo para escolher no draft) e grava um checkpoint do estado para poder se recuperar.

**Dados.** Contas, perfis, cartas do álbum, histórico, ranking, conquistas e eventos ficam num banco SQL. No original era o D1, que é SQLite. São 62 tabelas e cerca de 340 consultas SQL espalhadas por mais de 20 arquivos do servidor.

**Tarefas periódicas.** A cada 15 minutos o jogo apaga mensagens de amigos vencidas, expira trocas de cartas pendentes, limpa registros antigos de tentativa de login e dispara avisos de eventos por notificação push.

**Fim de competição.** Quando uma competição termina, o servidor grava o resultado e avalia conquistas e objetivos de eventos do jogador. Essa avaliação varre o histórico do jogador e é a parte mais pesada do fluxo, e o resultado aparece na tela de fim de competição.

## 3. Arquitetura na AWS

Tudo está na região `us-east-1`, na VPC padrão.

```
Navegador ──HTTPS──> CloudFront ──HTTP──> EC2 (Nginx ──> Node.js) ──> RDS PostgreSQL
    │                                         │
    │ imagens                                 └──> Lambda ucl-achievements (fim de competição)
    └────────────> S3 (assets/)
                                  EventBridge (15 min) ──> Lambda ucl-scheduled ──> RDS
                                                                    └──> S3 (backups/)
                                  EC2 ──lê pelo SDK──> S3 (backups/)
```

### Os componentes

**CloudFront.** Fica na frente da EC2 e entrega HTTPS com o certificado padrão `*.cloudfront.net`, já que o projeto não tem domínio próprio. Redireciona HTTP para HTTPS e aceita todos os métodos, para a API e o WebSocket passarem. O endereço do jogo é https://dvptoerdv0uyu.cloudfront.net.

**EC2** (`t3.small`, Amazon Linux 2023, IP elástico). Roda o Nginx e o servidor Node.js, este sob o systemd. O Nginx entrega os arquivos do site, repassa `/api` ao Node (inclusive o WebSocket em `/api/realtime`, com timeout longo) e manda as imagens para o S3. O Node roda as salas online e a API de contas. Não existe porta 22 aberta: o acesso à máquina é pelo Systems Manager (Session Manager).

**RDS PostgreSQL 17** (`db.t4g.micro`, 20 GB, Single-AZ, sem acesso público). Guarda tudo o que o D1 guardava e também o checkpoint de cada sala, o que faz uma sala sobreviver a um reinício do servidor.

**S3.** Um bucket com três usos. O prefixo `assets/` guarda as cerca de 4.300 imagens, fontes e sons do jogo e tem leitura pública. O prefixo `deploy/` guarda os pacotes que a EC2 baixa para atualizar. O prefixo `backups/` guarda a foto diária do jogo (explicada adiante). `deploy/` e `backups/` são privados.

**Lambda** (Node.js 22, 256 MB, 60 s, dentro da VPC). São duas funções, descritas na seção 4.

**EventBridge.** A regra `ucl-scheduled-15min` dispara a Lambda do cron a cada 15 minutos.

**Systems Manager.** O Parameter Store guarda a senha do banco e a URL de conexão como `SecureString`. A EC2 lê esses valores pela própria role quando o servidor sobe, então nenhum segredo está no repositório. O Session Manager substitui o SSH.

**IAM e grupos de segurança.** Cada parte tem uma role com o mínimo de permissões. O banco só aceita conexões da EC2 e das Lambdas. As Lambdas chegam ao S3 por um endpoint de gateway da VPC, que é gratuito e evita o NAT Gateway.

### Os fluxos principais

**Uma requisição comum.** O navegador chama o CloudFront, que repassa à EC2. O Nginx encaminha `/api` ao Node, que consulta o RDS e responde.

**Uma imagem.** O Nginx responde com um redirecionamento 302 para o S3 e o navegador baixa de lá. A EC2 não carrega o peso das imagens. Três tipos de arquivo (a máscara das cartas, os sons e as músicas) são lidos pelo navegador em modo CORS, e um redirecionamento entre domínios quebraria isso, então para esses o Nginx busca no S3 e entrega pelo mesmo domínio, com cache local.

**Uma sala online.** O WebSocket passa por CloudFront e Nginx até o Node. A sala fica em memória e cada mudança relevante grava um checkpoint no RDS.

**Fim de competição.** O servidor grava o resultado no RDS e chama a Lambda `ucl-achievements` pelo SDK, de forma síncrona. A Lambda lê o histórico no banco, avalia conquistas e eventos, grava o que desbloqueou e devolve a lista, que aparece na tela. Se a chamada falhar, o servidor executa o mesmo código localmente. Gravar a competição nunca depende da Lambda estar no ar.

**Cron.** O EventBridge chama a `ucl-scheduled` a cada 15 minutos. Ela apaga mensagens e registros vencidos, expira trocas pendentes e dispara os avisos de eventos (o push só envia se houver chaves VAPID configuradas, o que hoje não há, então só as limpezas rodam). Se uma execução falhar, o EventBridge tenta de novo e a próxima rodada vem em 15 minutos. Tudo é idempotente.

**Foto diária.** Na primeira execução do cron de cada dia (UTC), a `ucl-scheduled` grava `backups/AAAA-MM-DD.json` no S3 pelo SDK. A foto tem só totais, sem dado de nenhum jogador: número de usuários, competições por modo, títulos, vitórias e gols. O custo é de três consultas agregadas por dia e cerca de 130 bytes no S3. Uma regra de ciclo de vida apaga os arquivos depois de 30 dias. A EC2 lê a foto mais recente pelo SDK na rota `GET /api/aws/backup/latest`.

## 4. As partes serverless

**`ucl-achievements`.** Chamada pela EC2 no fim de cada competição. Roda o mesmo código de avaliação que na Cloudflare rodava dentro do Worker (`server/post-competition.ts`), agora empacotado como função. Faz sentido como Lambda porque a avaliação é pontual e pesada, não precisa da conexão contínua das salas e o resultado volta na própria resposta.

**`ucl-scheduled`.** Roda o cron de 15 minutos e a foto diária. Antes ele rodava num `setInterval` dentro do processo da EC2, ou seja, parava quando a máquina parava. Como Lambda, passa a depender só do EventBridge. A lógica ficou em `server/scheduled.ts`, usada pelo Worker original, pelo servidor Node (testes) e pela Lambda.

**O que continua na EC2, de propósito.** As salas online precisam de conexão WebSocket contínua e de estado em memória, o que não combina com função efêmera. A API de contas, loja e álbum tem muitas rotas ligadas à camada de banco e não ganharia nada virando função.

Um detalhe que custou tempo: a Lambda dentro da VPC só acessa o S3 por causa do endpoint de gateway, e sem a permissão `s3:ListBucket` o S3 responde 403 em vez de 404 quando o arquivo ainda não existe. Isso fazia a verificação "o arquivo do dia já existe?" falhar até a permissão ser dada.

## 5. Como foi feita a transição da Cloudflare para a AWS

A decisão central foi mexer o mínimo possível no código do jogo e trocar o que fica por baixo dele. Cada peça da Cloudflare ganhou um substituto, e o código do jogo continua chamando as mesmas interfaces.

| Na Cloudflare | Na AWS |
|---|---|
| Worker (HTTP e WebSocket) | Node.js na EC2, atrás do Nginx, com o pacote `ws` |
| Durable Object `GameRoom` | Classe da sala em memória com checkpoint no PostgreSQL |
| Durable Object `RoomDirectory` | Mapa em memória com prazo de validade |
| D1 (SQLite) | RDS PostgreSQL |
| Arquivos estáticos e imagens | S3 e CloudFront, com o Nginx na frente |
| Cron do Worker | EventBridge e Lambda |

### 5.1 O banco: D1 sobre PostgreSQL

Reescrever as 340 consultas à mão era arriscado e inútil, porque o jogo original continua evoluindo. Em vez disso:

- `server/db/pg-d1.ts` expõe a mesma interface do D1 (`prepare`, `bind`, `first`, `all`, `run`, `batch`) sobre o driver `pg`. O `batch` roda numa transação e o `meta.changes` vem do número de linhas afetadas.
- `server/db/sql-translate.ts` traduz o SQL de SQLite para PostgreSQL na hora: marcadores de parâmetro, `INSERT OR IGNORE` e `OR REPLACE`, `ON CONFLICT`, `MIN` e `MAX` com vários argumentos, `GROUP_CONCAT`, `IS` e `IS NOT`, `LIMIT -1`, `ORDER BY rowid`, `unixepoch()`, `SUM` de expressão booleana, `COALESCE` de `json_extract` com número, entre outros.
- `aws/compat.pg.sql` recria no PostgreSQL as funções JSON do SQLite que o jogo usa (`json_extract`, `json_valid`, `json_type`, `json_set`, `json_remove`, `json_each`) e a função `changes()`. As colunas JSON do jogo são TEXT, como no D1.
- `aws/schema.pg.sql` é o esquema final convertido, gerado por `pnpm aws:schema` a partir das migrações do jogo (os tipos `INTEGER` viram `BIGINT`, porque há datas em milissegundos).
- Os testes rodam contra um PostgreSQL de verdade em memória (PGlite), sem Docker. `server/db/sql-compat.test.ts` extrai todo SQL estático de `server/*.ts` e pede ao PostgreSQL para analisar cada comando já traduzido, o que pega erro de sintaxe, tabela ou coluna inexistente sem precisar de dados.

### 5.2 As salas: Durable Objects sem Cloudflare

Em vez de reescrever a lógica das salas (fila serial, transações de mensagens, checkpoints, timers), o servidor Node reaproveita o `cloudflare-worker.ts` sem alteração e fornece substitutos para as poucas APIs da Cloudflare que ele usa (`server/node/cf-shim.ts`): o par de WebSockets, o armazenamento chave-valor do objeto (em memória ou em PostgreSQL), alarmes, e o espaço de nomes que cria uma instância por código de sala. O `server/node/host.ts` sobe o HTTP e o WebSocket, descarta salas ociosas e restaura os alarmes no início.

### 5.3 Migrações em um banco que já existe

O esquema inicial só era aplicado em banco vazio. Isso funcionou na primeira implantação, mas o jogo original recebeu mais de cem commits depois, com as migrações `0060` a `0071`, e o RDS já em uso não as receberia. O `server/node/migrate.ts` resolve isso: ao subir com `DB_AUTO_MIGRATE=1`, aplica em transação, uma vez cada, as migrações de `migrations/` que ainda não constam na tabela `aws_migrations`, traduzidas para PostgreSQL. Um banco anterior ao executor é tratado como estando na migração `0059`. A `0068` usa uma versão própria em `aws/migrations-pg/`, porque o SQLite aceita `ELSE 0` num `CASE` booleano e o PostgreSQL não.

Os testes (`server/node/migrate.test.ts`) conferem que um banco no estado antigo, depois das migrações, fica com as mesmas colunas e tipos do esquema final, e que as migrações de dados `0060` e `0068` deixam o mesmo resultado no PostgreSQL e no SQLite.

### 5.4 Imagens, site e implantação

O site compilado vai para a EC2 e as imagens para o S3 (`aws s3 sync`). Um `install.sh` monta o Nginx com a lista de pastas de imagem e o endereço do bucket. A atualização da máquina não recria nada: os pacotes são enviados para `deploy/` no S3 e o script `/opt/ucl/update.sh`, executado pelo Systems Manager, baixa, desempacota, reinstala e reinicia o serviço. Os scripts do pacote são gravados com final de linha LF, porque no Windows eles saíam com CRLF e a EC2 se recusava a executá-los.

### 5.5 A atualização de conteúdo (05/12/2026)

A cópia AWS tinha sido feita em 15/11/2026. O jogo original seguiu evoluindo (álbum, amuletos, Panteão, competições personalizadas, rivalidade) e a cópia ficou para trás. A atualização foi um merge do repositório original numa branch separada, com cinco conflitos resolvidos mantendo o código novo do jogo e reaplicando a camada AWS por cima. Depois vieram o executor de migrações, os ajustes de compatibilidade que os testes e a bateria ao vivo foram revelando, um snapshot manual do RDS antes de mexer (`ucl-immortals-pre-atualizacao-2026-12-05`) e o deploy. Na atualização de 07/12/2026 entraram mais 567 commits do jogo original (leilão online, modo personalizado, Time dos Sonhos, X1, Mercado, Álbum com páginas) e duas migrações novas, aplicadas pelo executor no start do servidor. O merge foi feito com `git merge-recursive 4c72320d -- HEAD upstream/master`, gravado como commit de um pai só. Na próxima atualização, use como base o último commit do jogo incorporado, hoje `42135ffb`.

### 5.6 Revisão das Lambdas (06/12/2026)

O jogo original deixou de arquivar o relatório das competições antigas em 20/11/2026: a rotina de retenção custava mais leituras e gravações do que economizava, e cada competição ocupa só cerca de 14 KB. A cópia AWS tinha restaurado esse arquivamento no merge (uma Lambda enviava ao S3 tudo o que passava da 20ª competição), o que a afastava do jogo e apagaria o relatório das competições novas. O arquivamento foi removido por completo: a Lambda `ucl-archive`, o código, a rota, o trecho do cliente, as permissões e a dependência do S3.

Sem o arquivamento, o jogo deixou de usar o S3 pelo SDK durante a execução, e o enunciado pede isso. Foi por isso que entrou a foto diária (seção 3). Ela é um uso de operação, não de regra de jogo, e é assim que deve ser apresentada.

## 6. O que o enunciado pede e como está atendido

### Parte 2: requisitos da aplicação

| Requisito | Como está atendido | Como mostrar |
|---|---|---|
| 1. Duas instâncias, uma com a aplicação e servidor de aplicação, outra com o SGBD (pode ser um serviço de banco no lugar da VM) | EC2 com Nginx e Node.js, e RDS PostgreSQL no lugar da segunda máquina (permitido pelo item 1.1) | Console: EC2 `ucl-immortals-app` e RDS `ucl-immortals-db` |
| 2. Blob (S3) para dados estáticos, usando o SDK (pode usar outras formas) | S3 guarda as imagens do jogo (o navegador lê direto) e a foto diária: a Lambda grava com o SDK e a EC2 lê com o SDK | `aws s3 ls` do bucket e a rota `/api/aws/backup/latest` |
| 3. Serviço serverless para um aspecto específico da aplicação | Duas Lambdas: avaliação de conquistas no fim de cada competição e cron de 15 minutos | Console das funções e logs no CloudWatch |
| Extras (serão bem recebidos) | CloudFront (HTTPS), EventBridge, Systems Manager (Parameter Store e Session Manager), IAM, VPC com endpoint do S3 | Console de cada um |

Uma observação honesta sobre o item 2: as imagens chegam ao bucket por `aws s3 sync` (linha de comando) e o navegador as baixa direto do S3, sem passar por código nosso. O uso do SDK, em tempo de execução, é o da foto diária. Se a banca perguntar, é essa a resposta.

### Parte 3: apresentação

O enunciado da apresentação pede (1) slides com a descrição da aplicação e do público, as tecnologias e bibliotecas, a arquitetura e o uso da nuvem e as lições aprendidas, e (2) a demonstração do sistema em execução.

Os 12 slides em `faculdade/UCL-Immortals-AWS.pptx` seguem a ordem do enunciado: aplicação e público (slides 2 e 3), tecnologias e bibliotecas (4), arquitetura e uso da nuvem (5 a 7), um slide para cada requisito da Parte 2 (8 a 10), a adaptação do banco (11) e o roteiro da demonstração (12). Cada slide tem notas de apoio para a fala. Os slides foram refeitos em 07/12/2026. As lições aprendidas estão na seção 10 deste documento e não têm slide próprio.

## 7. Segurança, custo e operação

**Segurança.** Banco sem acesso público, sem porta 22, segredos no Parameter Store, permissões mínimas por role, `deploy/` e `backups/` privados. Pontos fracos conhecidos: o tráfego entre CloudFront e EC2 é HTTP (a origem está configurada como `http-only`, porque a EC2 não tem certificado), por isso o servidor aceita cookies sem o atributo `Secure` (`ALLOW_INSECURE_COOKIES=1`). A conta AWS usada no trabalho é a conta raiz, o que não é uma boa prática. O ideal seria criar um usuário IAM para o dia a dia.

**Custo.** Estimativa ligado o tempo todo: EC2 `t3.small` com disco cerca de US$ 17, RDS cerca de US$ 14, IPv4 público cerca de US$ 3,65 e o resto (Lambda, S3, CloudFront, logs) perto de US$ 1, ou seja, uns US$ 36 por mês. Ficaram de fora de propósito o NAT Gateway, o balanceador de carga e o RDS em duas zonas, que são os itens que mais pesariam. O CloudFront e as Lambdas ficam dentro da cota gratuita. O custo cai se a EC2 ficar desligada fora dos testes.

**Ligar e desligar.** O RDS e a EC2 geram custo. Para parar a EC2:

```powershell
aws ec2 stop-instances --instance-ids i-048ef23db811e1505 --profile ucl-dad --region us-east-1
```

E para ligar de novo antes da apresentação (o servidor sobe sozinho, e o IP elástico não muda):

```powershell
aws ec2 start-instances --instance-ids i-048ef23db811e1505 --profile ucl-dad --region us-east-1
```

Depois de ligar, vale esperar uns dois minutos e abrir o site. O RDS parado volta sozinho depois de sete dias, então se ele estiver parado é preciso religar também.

**Atualizar o jogo.**

```powershell
pnpm build
node aws/scripts/build-server.mjs
node aws/scripts/build-lambdas.mjs
```

Depois compactar `dist-server` em `server.tgz` e o site em `public.tgz` (sem as pastas de imagem listadas em `dist-server/image-prefixes.txt`), enviar os dois para `s3://<bucket>/deploy/`, rodar `/opt/ucl/update.sh` na EC2 pelo Systems Manager e, se mudou, atualizar as Lambdas com `aws lambda update-function-code`. O passo a passo com os comandos está no `PLANO.md`, seção 9.

## 8. Testes e resultados

**Locais.** Os testes do servidor rodam com PostgreSQL em memória (PGlite). Eles cobrem a camada D1 sobre PostgreSQL, o tradutor de SQL (inclusive a análise de todo o SQL estático do servidor), o servidor Node com salas, WebSocket e checkpoint, uma competição online completa com dois jogadores, o executor de migrações, as Lambdas, o S3 e a Lambda simulados pelo SDK e a foto diária.

**Ao vivo.** O script `aws/scripts/live-check.mjs` testa o sistema implantado, pela internet, como um jogador faria: cria contas, joga 23 campanhas solo, joga uma competição online inteira com dois jogadores por WebSocket (o `online-driver.mjs` faz as jogadas), confere as Lambdas, o cron, o S3 e o banco, e imprime o resumo. Resultado da última rodada: 48 de 48 verificações OK, em cerca de quatro minutos. Para rodar:

```powershell
$env:AWS_PROFILE = 'ucl-dad'
npx tsx aws/scripts/live-check.mjs https://dvptoerdv0uyu.cloudfront.net ucl-immortals-dad2026-798aa0
```

O script deixa contas de teste (`live.*`) no banco. Depois de rodar, convém apagá-las antes da apresentação para o jogo aparecer limpo.

**O que a bateria ao vivo achou.** Dois problemas que os testes locais não mostravam: uma consulta que dava erro 500 na rota do evento principal (`COALESCE(json_extract(...), n)` com número diferente de zero) e um estouro de memória do Node numa partida online na máquina de 1 GB, o que levou à `t3.small`, ao swap e ao limite de heap ajustado.

## 9. Limitações e decisões

- As salas ficam na memória de uma única EC2. Isso é o que o jogo original já faz (uma sala vive num lugar só), mas significa que o servidor não escala para várias máquinas sem uma camada de roteamento por sala. O checkpoint no banco garante a recuperação depois de um reinício, não a distribuição.
- O push de notificações não está ativo na AWS, porque não há chaves VAPID configuradas. O código está pronto e só falta definir as três variáveis.
- A foto diária tem só totais e serve como demonstração do uso do S3 pelo SDK, não como backup completo. O backup real do banco é o do RDS (automático de um dia, mais o snapshot manual de 05/12).
- Não há domínio próprio, por isso o certificado é o do CloudFront.
- Ao fim do projeto, convém apagar o que gera custo (RDS, EC2, IP elástico, bucket, Lambdas, regra do EventBridge, endpoint e grupos de segurança) e, se quiser, apagar também o snapshot do RDS.

## 10. Lições aprendidas

1. Isolar a plataforma numa camada paga muito bem. Como a Cloudflare ficou atrás de uma interface (banco, salas, armazenamento), as regras do jogo quase não mudaram e a atualização de conteúdo foi um merge, não uma reescrita.
2. Testar de verdade na nuvem acha o que o teste local não acha. A bateria ao vivo revelou o erro 500 e a falta de memória, e depois ajudou a conferir cada correção.
3. Serverless tem detalhes de configuração que não aparecem na teoria: a rede da Lambda dentro da VPC, o endpoint do S3, as permissões de listagem (403 no lugar de 404), o empacotamento do zip e o formato dos finais de linha.
4. Um banco que já existe precisa de um executor de migrações. Criar o esquema uma vez só serve para o primeiro deploy.
5. Nem tudo deve virar função. As salas em tempo real ficam melhor numa máquina sempre ligada, e as Lambdas ficam com o que é pontual.
6. Olhar o custo desde o começo mudou decisões (sem NAT, sem balanceador, sem Multi-AZ, EC2 desligada fora dos testes).

## 11. Roteiro sugerido para a demonstração

1. Ligar a EC2 e o RDS com antecedência e abrir o jogo pelo endereço do CloudFront, mostrando o HTTPS.
2. Criar uma conta e jogar o começo de uma campanha solo (mostra a API, o banco e as imagens do S3).
3. No console da AWS, mostrar a EC2, o RDS, o bucket com `assets/`, `deploy/` e `backups/`, as duas Lambdas e a regra do EventBridge.
4. Abrir `/api/aws/backup/latest` no navegador (a EC2 lendo do S3 pelo SDK) e, no CloudWatch, os logs da `ucl-scheduled`.
5. Se der tempo, abrir uma sala online com duas abas.

Para ter algo para mostrar no fim de uma competição sem jogar uma inteira, o cadastro de uma conta nova e uma campanha curta bastam para ver as conquistas voltando da Lambda.
