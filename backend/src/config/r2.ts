import fs from 'fs';
import path from 'path';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env';

const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function ensureLocalDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

class StorageService {
  private s3: S3Client | null = null;

  constructor() {
    if (
      env.R2_ENABLED &&
      env.R2_ENDPOINT &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY
    ) {
      this.s3 = new S3Client({
        region: 'auto',
        endpoint: env.R2_ENDPOINT,
        credentials: {
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        },
      });
    }
  }

  async uploadBuffer(
    key: string,
    body: Buffer,
    contentType: string
  ): Promise<{ key: string; url: string }> {
    const cleanKey = key.replace(/^\/+/, '');
    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: cleanKey,
          Body: body,
          ContentType: contentType,
        })
      );
      const base = env.R2_PUBLIC_CDN_URL.replace(/\/+$/, '');
      return { key: cleanKey, url: `${base}/${cleanKey}` };
    }

    const fullPath = path.join(LOCAL_UPLOADS_DIR, cleanKey);
    ensureLocalDir(fullPath);
    fs.writeFileSync(fullPath, body);
    const base = env.R2_PUBLIC_CDN_URL.replace(/\/+$/, '');
    return { key: cleanKey, url: `${base}/${cleanKey}` };
  }

  async getSignedDownloadUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const cleanKey = key.replace(/^\/+/, '');
    if (this.s3) {
      const cmd = new GetObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: cleanKey,
      });
      return getSignedUrl(this.s3, cmd, { expiresIn: expiresInSeconds });
    }
    const base = env.R2_PUBLIC_CDN_URL.replace(/\/+$/, '');
    return `${base}/${cleanKey}`;
  }
}

export const storageService = new StorageService();
