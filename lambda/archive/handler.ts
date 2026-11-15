import type { D1Database } from '@cloudflare/workers-types';
import { S3Client } from '@aws-sdk/client-s3';
import { archiveOldCompetitions, type CompetitionArchive } from '../../server/competition-archive.js';
import { S3CompetitionArchive } from '../../server/aws/s3-archive.js';
import { lambdaDatabase } from '../pg.js';

export interface ArchiveEvent { userId: string }

/** Envia ao S3 o registro completo das competições além das 20 mais recentes e remove-o do banco. */
export async function run(db: D1Database, archive: CompetitionArchive, event: ArchiveEvent): Promise<{ archived: number }> {
  if (typeof event?.userId !== 'string' || event.userId.length === 0 || event.userId.length > 100) throw new Error('userId inválido');
  return { archived: await archiveOldCompetitions(db, archive, event.userId) };
}

let s3Archive: S3CompetitionArchive | undefined;
export const handler = (event: ArchiveEvent) => {
  const bucket = process.env.ARCHIVE_BUCKET;
  if (!bucket) throw new Error('ARCHIVE_BUCKET não definido');
  s3Archive ??= new S3CompetitionArchive(new S3Client({}), bucket);
  return run(lambdaDatabase(), s3Archive, event);
};
