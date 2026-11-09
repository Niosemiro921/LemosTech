import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Logger } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface StoredFile {
  url: string;
  filename: string;
}

export interface MediaStorage {
  put(filename: string, buffer: Buffer, contentType: string): Promise<StoredFile>;
}

interface S3StorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  forcePathStyle: boolean;
}

class LocalMediaStorage implements MediaStorage {
  constructor(
    private readonly uploadDir: string,
    private readonly publicBaseUrl: string,
  ) {}

  async put(filename: string, buffer: Buffer): Promise<StoredFile> {
    await mkdir(this.uploadDir, { recursive: true });
    await writeFile(join(this.uploadDir, filename), buffer);
    return { url: `${this.publicBaseUrl}/${filename}`, filename };
  }
}

class S3MediaStorage implements MediaStorage {
  private readonly client: S3Client;

  constructor(private readonly options: S3StorageOptions) {
    this.client = new S3Client({
      endpoint: options.endpoint,
      region: options.region,
      forcePathStyle: options.forcePathStyle,
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
    });
  }

  async put(filename: string, buffer: Buffer, contentType: string): Promise<StoredFile> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: filename,
        Body: buffer,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      url: `${this.options.publicBaseUrl.replace(/\/$/, '')}/${filename}`,
      filename,
    };
  }
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

export function createMediaStorage(): MediaStorage {
  const driver = (process.env.MEDIA_STORAGE_DRIVER ?? '').trim().toLowerCase();
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL?.trim();

  const hasS3Config = Boolean(endpoint && bucket && accessKeyId && secretAccessKey && publicBaseUrl);
  const useS3 = driver === 's3' || (driver !== 'local' && hasS3Config);

  if (driver === 's3' && !hasS3Config) {
    throw new Error(
      'MEDIA_STORAGE_DRIVER=s3 requer S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY e S3_PUBLIC_BASE_URL.',
    );
  }

  if (useS3) {
    Logger.log(`Media storage: S3/R2 (bucket "${bucket}").`, 'MediaStorage');
    return new S3MediaStorage({
      endpoint: endpoint!,
      region: process.env.S3_REGION?.trim() || 'auto',
      bucket: bucket!,
      accessKeyId: accessKeyId!,
      secretAccessKey: secretAccessKey!,
      publicBaseUrl: publicBaseUrl!,
      forcePathStyle: readBoolean(process.env.S3_FORCE_PATH_STYLE, true),
    });
  }

  const uploadDir = process.env.MEDIA_STORAGE_PATH?.trim() || join(process.cwd(), 'uploads');
  const localBaseUrl = (process.env.MEDIA_PUBLIC_BASE_URL?.trim() || '/uploads').replace(/\/$/, '');
  Logger.log(`Media storage: disco local (${uploadDir}).`, 'MediaStorage');
  return new LocalMediaStorage(uploadDir, localBaseUrl);
}
