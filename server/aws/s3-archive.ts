import { GetObjectCommand, NoSuchKey, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { gunzipSync, gzipSync } from 'node:zlib';
import { archiveKey, type ArchivedCompetition, type CompetitionArchive } from '../competition-archive.js';

/** Arquivo de competições antigas no S3, sempre pelo SDK. O objeto é o JSON compactado com gzip. */
export class S3CompetitionArchive implements CompetitionArchive {
  constructor(private readonly client: S3Client, private readonly bucket: string) {}

  async put(userId: string, competitionId: string, record: ArchivedCompetition): Promise<void> {
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: archiveKey(userId, competitionId),
      Body: gzipSync(JSON.stringify(record)),
      ContentType: 'application/json',
      ContentEncoding: 'gzip',
    }));
  }

  async get(userId: string, competitionId: string): Promise<ArchivedCompetition | null> {
    try {
      const response = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: archiveKey(userId, competitionId) }));
      const bytes = await response.Body?.transformToByteArray();
      if (!bytes) return null;
      return JSON.parse(new TextDecoder().decode(gunzipSync(bytes))) as ArchivedCompetition;
    } catch (error) {
      if (error instanceof NoSuchKey || (error as { name?: string }).name === 'NoSuchKey') return null;
      throw error;
    }
  }
}
