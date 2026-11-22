# Deploy na Cloudflare

O frontend, o multiplayer e as contas são publicados pelo mesmo Worker
(`server/cloudflare-worker.ts`, configurado em `wrangler.jsonc`):

- **Assets estáticos**: `dist/public`, gerado pelo `vite build`, com fallback de SPA.
- **Multiplayer**: cada sala é uma Durable Object `GameRoom` própria. O estado
  sobrevive a hibernações/reinícios, os sockets permanecem conectados durante a
  hibernação e os timers de draft, abandono e limpeza viram alarmes persistidos.
  A Durable Object `RoomDirectory` só reserva os códigos de sala.
- **Contas**: o D1 `ucl-immortals-prod` guarda usuários, sessões, perfis,
  amizades, convites, presença, histórico e recordes (ver `docs/ACCOUNT_SETUP.md`).

O endereço continua `ucl-immortals.josefflessa.workers.dev`. Não há servidor de
backend separado: em produção o cliente fala com `/api/realtime` no mesmo host.
As notificações push precisam das chaves VAPID do Worker; veja
[`docs/WEB_PUSH_SETUP.md`](docs/WEB_PUSH_SETUP.md) antes de ativá-las.

## Publicar

O Worker está conectado ao Cloudflare Workers Builds: cada push em `master` aciona
build e publicação automaticamente. Confira o check **Workers Builds: ucl-immortals**
no commit do GitHub; quando conclui com sucesso, o check mostra o ID da versão.

Se houver migração nova em `migrations/`, aplique-a no D1 remoto antes do push.
Os passos manuais abaixo servem para recuperação se o build automático falhar.

1. Entre na conta Cloudflare que publica `ucl-immortals`:

   ```powershell
   pnpm exec wrangler login
   ```

2. Se houver migração nova em `migrations/`, aplique no D1 de produção:

   ```powershell
   pnpm exec wrangler d1 migrations apply ucl-immortals-prod --remote
   ```

3. Publique o Worker (o primeiro deploy também cria as Durable Objects):

   ```powershell
   pnpm deploy:cloudflare
   ```

## Backup e restauração do D1

Antes de cada migração, faça uma cópia do banco:

```powershell
pnpm exec wrangler d1 export ucl-immortals-prod --remote --output=backup-AAAA-MM-DD.sql
```

O Time Travel guarda o histórico do D1 (7 dias no plano Free, 30 dias no Workers Paid, confira em
developers.cloudflare.com/d1/reference/time-travel). Para ver os pontos e voltar o banco a um instante:

```powershell
pnpm exec wrangler d1 time-travel info ucl-immortals-prod
pnpm exec wrangler d1 time-travel restore ucl-immortals-prod --timestamp=<UNIX_TIMESTAMP>
```

A restauração sobrescreve o banco no lugar, então anote o instante antes de restaurar e prefira exportar o estado atual primeiro.
O estado das salas online (Durable Objects) não entra no Time Travel do D1.

## Uso e custo

`pnpm exec wrangler d1 info ucl-immortals-prod` mostra leituras e escritas das últimas 24 h, e
`pnpm exec wrangler d1 insights ucl-immortals-prod --time-period 7d --sort-by reads --limit 10` lista as consultas mais caras.
Os logs do Worker estão ligados com 10% de amostragem (`observability` no `wrangler.jsonc`). A auditoria de lançamento e os limites
vigentes estão em [`docs/LANCAMENTO_AUDITORIA.md`](docs/LANCAMENTO_AUDITORIA.md).

## Validação antes de publicar

```powershell
pnpm check
pnpm test
pnpm build
pnpm exec wrangler deploy --dry-run
```

## Desenvolvimento local

- `pnpm dev`: só a interface (Vite na porta 3000). O multiplayer usa o Socket.IO
  embutido no Vite, com os mesmos handlers do Durable Object.
- `pnpm dev:all`: Vite + Worker local na porta 8787 com D1 local, necessário para
  testar contas, perfis e amizades.
- `pnpm dev:cloudflare`: build completo servido pelo `wrangler dev`.
