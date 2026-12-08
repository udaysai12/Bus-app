import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env';

function resolveCloudinaryCredentials(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    return {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
    };
  }
  if (env.CLOUDINARY_URL) {
    try {
      const parsed = new URL(env.CLOUDINARY_URL);
      if (parsed.protocol === 'cloudinary:' && parsed.hostname && parsed.username && parsed.password) {
        return {
          cloudName: parsed.hostname,
          apiKey: decodeURIComponent(parsed.username),
          apiSecret: decodeURIComponent(parsed.password),
        };
      }
    } catch {
      return null;
    }
  }
  return null;
}

class StorageService {
  private cloudinaryReady = false;

  constructor() {
    const creds = env.NODE_ENV !== 'test' ? resolveCloudinaryCredentials() : null;
    if (creds) {
      cloudinary.config({
        cloud_name: creds.cloudName,
        api_key: creds.apiKey,
        api_secret: creds.apiSecret,
        secure: true,
      });
      this.cloudinaryReady = true;
    }
  }

  get provider(): 'cloudinary' | 'unconfigured' {
    return this.cloudinaryReady ? 'cloudinary' : 'unconfigured';
  }

  async uploadBuffer(
    key: string,
    body: Buffer,
    contentType: string
  ): Promise<{ key: string; url: string }> {
    if (!this.cloudinaryReady) {
      throw new Error(
        'Cloudinary storage is not configured. Set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET.'
      );
    }

    const cleanKey = key.replace(/^\/+/, '');
    const isImage = contentType.startsWith('image/');
    const resourceType: 'image' | 'raw' = isImage ? 'image' : 'raw';
    const rootFolder = env.CLOUDINARY_FOLDER.replace(/^\/+|\/+$/g, '');
    const parsed = path.posix.parse(cleanKey);
    const folder = [rootFolder, parsed.dir].filter(Boolean).join('/');
    // Raw files on Cloudinary keep their extension in public_id for proper download MIME handling.
    const publicId = isImage ? parsed.name : `${parsed.name}${parsed.ext}`;

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: resourceType,
          overwrite: true,
        },
        (err, result) => {
          if (err || !result) {
            reject(err ?? new Error('Cloudinary upload failed'));
            return;
          }
          resolve({ key: result.public_id, url: result.secure_url });
        }
      );
      stream.end(body);
    });
  }

  async getSignedDownloadUrl(key: string): Promise<string> {
    if (key.startsWith('http://') || key.startsWith('https://')) {
      return key;
    }
    if (!this.cloudinaryReady) {
      throw new Error('Cloudinary storage is not configured.');
    }
    const cleanKey = key.replace(/^\/+/, '');
    const resourceType = cleanKey.endsWith('.pdf') ? 'raw' : 'image';
    return cloudinary.url(cleanKey, { resource_type: resourceType, secure: true });
  }
}

export const storageService = new StorageService();
