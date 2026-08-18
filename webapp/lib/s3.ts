import { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const client = new S3Client({});
const ingestBucket = process.env.INGEST_BUCKET_NAME!;
const outputBucket = process.env.OUTPUT_BUCKET_NAME!;

export async function createUploadUrl(videoId: string, extension: string, contentType: string): Promise<string> {
  const key = `uploads/${videoId}/original.${extension}`;
  const command = new PutObjectCommand({ Bucket: ingestBucket, Key: key, ContentType: contentType });
  return getSignedUrl(client, command, { expiresIn: 15 * 60 });
}

async function deletePrefix(bucket: string, prefix: string): Promise<void> {
  const { Contents } = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
  const keys = (Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
  if (keys.length === 0) return;
  await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys } }));
}

export async function deleteVideoObjects(videoId: string): Promise<void> {
  await Promise.all([deletePrefix(ingestBucket, `uploads/${videoId}/`), deletePrefix(outputBucket, `renditions/${videoId}/`)]);
}
