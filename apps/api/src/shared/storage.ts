import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/environment.js';
import { AppError } from './errors.js';

const PRESIGN_TTL_SECONDS = 300; // 5 minutes

const INLINE_PREVIEW_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

let cachedClient: S3Client | null = null;
let cachedConfigKey = '';

function getStorageConfig() {
  const endpoint = env.S3_ENDPOINT.trim();
  const bucket = env.S3_BUCKET.trim();
  const region = env.S3_REGION.trim() || 'auto';
  const accessKeyId = env.S3_ACCESS_KEY_ID.trim();
  const secretAccessKey = env.S3_SECRET_ACCESS_KEY.trim();
  const forcePathStyle = env.S3_FORCE_PATH_STYLE.trim().toLowerCase() !== 'false';

  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new AppError(
      503,
      'INTERNAL_ERROR',
      'File storage is not configured. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.',
    );
  }

  return { endpoint, bucket, region, accessKeyId, secretAccessKey, forcePathStyle };
}

function getS3Client(): { client: S3Client; bucket: string } {
  const cfg = getStorageConfig();
  const key = `${cfg.endpoint}|${cfg.bucket}|${cfg.region}|${cfg.forcePathStyle}|${cfg.accessKeyId}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = new S3Client({
      region: cfg.region,
      ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}),
      forcePathStyle: cfg.forcePathStyle,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
    cachedConfigKey = key;
  }
  return { client: cachedClient, bucket: cfg.bucket };
}

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'attachment';
  const cleaned = base
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[_.-]+/, '')
    .slice(0, 140);
  return cleaned || 'attachment';
}

export function buildNoteObjectKey(classroomId: string, fileName: string): string {
  return `classrooms/${classroomId}/${randomUUID()}-${sanitizeFileName(fileName)}`;
}

export function isInlinePreviewMime(mimeType: string): boolean {
  return INLINE_PREVIEW_MIMES.has(mimeType.toLowerCase());
}

export function buildContentDisposition(fileName: string, mimeType: string): string {
  const safe = sanitizeFileName(fileName);
  const mode = isInlinePreviewMime(mimeType) ? 'inline' : 'attachment';
  return `${mode}; filename="${safe}"`;
}

export const objectStorageService = {
  isConfigured(): boolean {
    return Boolean(
      env.S3_BUCKET.trim() && env.S3_ACCESS_KEY_ID.trim() && env.S3_SECRET_ACCESS_KEY.trim(),
    );
  },

  async createPresignedPutUrl(input: {
    objectKey: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<{ uploadUrl: string; expiresInSeconds: number; requiredHeaders: Record<string, string> }> {
    const { client, bucket } = getS3Client();
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: input.objectKey,
      ContentType: input.mimeType,
      ContentLength: input.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: PRESIGN_TTL_SECONDS });
    return {
      uploadUrl,
      expiresInSeconds: PRESIGN_TTL_SECONDS,
      requiredHeaders: {
        'Content-Type': input.mimeType,
      },
    };
  },

  async createPresignedGetUrl(input: {
    objectKey: string;
    fileName: string;
    mimeType: string;
  }): Promise<{ downloadUrl: string; expiresInSeconds: number }> {
    const { client, bucket } = getS3Client();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: input.objectKey,
      ResponseContentDisposition: buildContentDisposition(input.fileName, input.mimeType),
      ResponseContentType: input.mimeType,
    });
    const downloadUrl = await getSignedUrl(client, command, { expiresIn: PRESIGN_TTL_SECONDS });
    return {
      downloadUrl,
      expiresInSeconds: PRESIGN_TTL_SECONDS,
    };
  },

  async headObject(objectKey: string): Promise<{ contentLength: number; contentType: string | null }> {
    const { client, bucket } = getS3Client();
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      }),
    );
    return {
      contentLength: res.ContentLength ?? 0,
      contentType: res.ContentType ?? null,
    };
  },

  async deleteObject(objectKey: string): Promise<void> {
    const { client, bucket } = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      }),
    );
  },
};
