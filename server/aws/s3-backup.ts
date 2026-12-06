import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, NoSuchKey, NotFound, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { BackupStore } from '../backup.js';

/** Fotos diárias no S3 pelo SDK (prefixo `backups/`, privado). */
export class S3BackupStore implements BackupStore {
  constructor(private readonly client: S3Client, private readonly bucket: string) {}

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return true;
    } catch (error) {
      if (error instanceof NotFound || error instanceof NoSuchKey) return false;
      throw error;
    }
  }

  async put(key: string, body: string): Promise<void> {
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: 'application/json' }));
  }

  async latest(): Promise<{ key: string; body: string } | null> {
    // Um arquivo por dia e expiração em 30 dias (regra do bucket): cabe numa página de listagem.
    const listed = await this.client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: 'backups/' }));
    const key = (listed.Contents ?? []).map(object => object.Key ?? '').sort().at(-1);
    if (!key) return null;
    const object = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return { key, body: await object.Body!.transformToString() };
  }
}
