# Contas e dados online

O jogo continua funcionando como convidado. A conta é uma camada opcional: o navegador sem sessão usa o mesmo fluxo local de antes e não grava histórico de conta.

## Cadastro próprio

O login não depende de Google, e-mail ou lista de usuários de teste. Cada jogador pode criar uma conta com:

- nome de usuário único;
- senha com pelo menos oito caracteres.

As senhas são derivadas com PBKDF2-SHA-256 e salt individual antes de serem gravadas. O Worker guarda somente o hash, nunca a senha original. As sessões usam tokens aleatórios armazenados como hash no D1 e cookie `HttpOnly` e `SameSite=Lax`; em produção o cookie também é `Secure`.

Não há recuperação automática de senha por e-mail. Se o jogador perder a senha, deverá criar outra conta.

## Persistência

- O D1 `ucl-immortals-prod` guarda perfis, sessões, amizades e histórico privado.
- Campanhas solo em andamento são mantidas no IndexedDB local e sincronizadas com a conta em blocos compactados; ao entrar em outro dispositivo, a cópia mais recente fica disponível para continuar.
- Amigos aceitos podem trocar mensagens diretas, que deixam de aparecer após 24 horas e são apagadas periodicamente pelo Worker.
- Trocas do álbum negociam somente cópias extras: a oferta fica pendente até a outra pessoa escolher uma carta repetida e aceitar.
- Remover um amigo apaga a conversa e as ofertas abertas, além da curtida que a própria conta deu ao perfil dele.
- O histórico guarda uma fotografia compacta da campanha completa ou parcial; partidas concluídas continuam registradas mesmo se a sala online for encerrada antes do torneio.
- Em campanhas solo, os recordes são registrados junto do histórico. No online, o servidor calcula os recordes quando a equipe do jogador é eliminada ou quando a sala conclui o torneio. Uma interrupção enquanto a equipe ainda disputa guarda estatísticas pessoais, mas não cria recordes oficiais.
- Os quatro recordes públicos são separados por dificuldade e limitados ao Top 10: gols, assistências, defesas e maior geral efetivo.
- Recordes carregam o nome do usuário, time e brasão salvos no momento da campanha; não expõem o histórico privado.

## Desenvolvimento local

Para trabalhar sem publicar cada alteração, use:

```powershell
pnpm dev:all
```

Isso mantém o Vite em `http://localhost:3000` com atualização da interface e inicia um Worker local na porta `8787`, usando um D1 local separado da produção. As migrações locais são aplicadas com:

```powershell
pnpm exec wrangler d1 migrations apply ucl-immortals-prod --local
```

Antes de publicar uma migração nova, aplique-a também no D1 de produção e só então publique o Worker:

```powershell
pnpm exec wrangler d1 migrations apply ucl-immortals-prod --remote
pnpm deploy:cloudflare
```

O comando `pnpm dev` continua disponível para trabalhar apenas na interface. Para testar cadastro, login, perfil e amizades localmente, prefira `pnpm dev:all`.

Depois de alterar o Worker ou as migrações, publique novamente:

```powershell
pnpm deploy:cloudflare
```

### Conta fixa para teste local

Use esta conta apenas com a versão local em `http://localhost:3000`:

- Usuário: `codex_conta_teste`
- Senha: `Codex-UCL-Local-2026!`

Ela já está criada no D1 local atual e o jogo foi aberto com essa sessão. O cadastro fica somente no D1 local, separado da produção; em uma instalação limpa, crie a conta pela tela de cadastro usando esses mesmos dados. Não use essas credenciais em produção.

## Segurança operacional

O modo convidado permanece disponível mesmo sem conta.

## Ambiente local: migrações e relógio

- O D1 local (`.wrangler/state`) não recebe as migrações sozinho. Depois de puxar o código ou criar uma migração, rode `npx wrangler d1 migrations apply ucl-immortals-prod --local`. Sem isso, rotas que usam tabelas novas falham (por exemplo, o evento principal e o passe da temporada).
- Rode **um só** `pnpm dev:all` por vez: ele usa a porta 8787 da API. O script confere a porta antes de começar e encerra toda a árvore de processos ao parar (no Windows, o Vite ficava órfão e ocupava as portas 3000, 3001 e seguintes).
- Para ver uma data futura (a nova temporada, por exemplo), abra o jogo com `?hoje=AAAA-MM-DD` e use `?hoje=agora` para voltar. Só funciona em desenvolvimento.
