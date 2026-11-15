/**
 * Ponto de entrada na EC2: `tsx server/node/main.ts`.
 * Variáveis de ambiente (nenhum segredo vai para o repositório):
 *   PORT (8787), HOST (127.0.0.1), STATIC_DIR (opcional, dist/public),
 *   DATABASE_URL ou PGHOST/PGUSER/PGPASSWORD/PGDATABASE, PGSSL=1 para RDS com TLS,
 *   DB_AUTO_MIGRATE=1 cria o esquema se o banco estiver vazio,
 *   VAPID_SUBJECT/VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY (opcionais, notificações push),
 *   AWS_REGION, ARCHIVE_BUCKET (S3 do arquivo), LAMBDA_ACHIEVEMENTS e LAMBDA_ARCHIVE (nomes das Lambdas).
 *   As credenciais AWS vêm da role da EC2, nunca de arquivo.
 */
import { PgD1Database } from '../db/pg-d1.js';
import { createPgPool, pgPoolDriver } from '../db/pg-driver.js';
import { bootstrapDatabase, createHost } from './host.js';

async function main() {
  const pool = createPgPool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : undefined,
    max: Number(process.env.PG_POOL_MAX ?? 10),
  });
  const db = new PgD1Database(pgPoolDriver(pool));
  if (process.env.DB_AUTO_MIGRATE === '1') await bootstrapDatabase(db);

  const host = await createHost({
    db,
    storage: 'pg',
    staticDir: process.env.STATIC_DIR,
    cron: true,
    vapid: {
      subject: process.env.VAPID_SUBJECT,
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    },
    aws: {
      region: process.env.AWS_REGION,
      archiveBucket: process.env.ARCHIVE_BUCKET,
      lambdaAchievements: process.env.LAMBDA_ACHIEVEMENTS,
      lambdaArchive: process.env.LAMBDA_ARCHIVE,
    },
  });
  const port = await host.listen(Number(process.env.PORT ?? 8787), process.env.HOST ?? '127.0.0.1');
  console.log(`[ucl-immortals] ouvindo na porta ${port}`);

  const shutdown = async () => {
    await host.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
