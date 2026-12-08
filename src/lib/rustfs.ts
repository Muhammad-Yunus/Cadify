import fs from 'fs';
import path from 'path';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

export interface StoredObjectResult {
  storageBackend: 'rustfs' | 'local-object-store';
  bucket: string;
  objectKey: string;
}

const LOCAL_RUSTFS_ROOT = path.resolve(process.cwd(), 'data', 'rustfs-objects');

let cachedClient: S3Client | null = null;
let bucketEnsured = false;

export function isRustFsConfigured(): boolean {
  return Boolean(
    process.env.RUSTFS_ENDPOINT &&
      process.env.RUSTFS_ACCESS_KEY &&
      process.env.RUSTFS_SECRET_KEY
  );
}

export function getRustFsBucket(): string {
  return process.env.RUSTFS_BUCKET || 'cadify-cad';
}

function getS3Client(): S3Client {
  if (!cachedClient) {
    cachedClient = new S3Client({
      endpoint: process.env.RUSTFS_ENDPOINT,
      region: process.env.RUSTFS_REGION || 'us-east-1',
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.RUSTFS_ACCESS_KEY || '',
        secretAccessKey: process.env.RUSTFS_SECRET_KEY || '',
      },
    });
  }
  return cachedClient;
}

async function ensureRustFsBucket(client: S3Client, bucket: string): Promise<void> {
  if (bucketEnsured) return;
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    bucketEnsured = true;
  } catch {
    try {
      await client.send(new CreateBucketCommand({ Bucket: bucket }));
      bucketEnsured = true;
    } catch (createErr) {
      console.error('RustFS bucket check/create warning:', createErr);
    }
  }
}

function resolveSafeLocalPath(bucket: string, objectKey: string): string {
  const safeBucket = bucket.replace(/[^a-zA-Z0-9._-]/g, '_');
  const baseDir = path.resolve(LOCAL_RUSTFS_ROOT, safeBucket);
  fs.mkdirSync(baseDir, { recursive: true });
  const target = path.resolve(baseDir, objectKey.replace(/^\/+/, ''));
  if (!target.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid object key path');
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  return target;
}

export async function putObjectInRustFs(params: {
  objectKey: string;
  body: Buffer;
  contentType: string;
}): Promise<StoredObjectResult> {
  const bucket = getRustFsBucket();

  if (isRustFsConfigured()) {
    const client = getS3Client();
    await ensureRustFsBucket(client, bucket);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: params.objectKey,
        Body: params.body,
        ContentType: params.contentType,
      })
    );
    return {
      storageBackend: 'rustfs',
      bucket,
      objectKey: params.objectKey,
    };
  }

  const localPath = resolveSafeLocalPath(bucket, params.objectKey);
  fs.writeFileSync(localPath, params.body);
  return {
    storageBackend: 'local-object-store',
    bucket,
    objectKey: params.objectKey,
  };
}

export async function getObjectFromRustFs(params: {
  storageBackend: string;
  bucket: string;
  objectKey: string;
}): Promise<Buffer> {
  if (params.storageBackend === 'rustfs' && isRustFsConfigured()) {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: params.bucket,
        Key: params.objectKey,
      })
    );
    if (!res.Body) {
      throw new Error('Empty object body from RustFS');
    }
    const chunks: Uint8Array[] = [];
    for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  const localPath = resolveSafeLocalPath(params.bucket, params.objectKey);
  if (!fs.existsSync(localPath)) {
    throw new Error('Stored object not found');
  }
  return fs.readFileSync(localPath);
}

export async function deleteObjectFromRustFs(params: {
  storageBackend: string;
  bucket: string;
  objectKey: string;
}): Promise<void> {
  if (params.storageBackend === 'rustfs' && isRustFsConfigured()) {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: params.bucket,
        Key: params.objectKey,
      })
    );
    return;
  }

  const localPath = resolveSafeLocalPath(params.bucket, params.objectKey);
  if (fs.existsSync(localPath)) {
    fs.unlinkSync(localPath);
  }
}
