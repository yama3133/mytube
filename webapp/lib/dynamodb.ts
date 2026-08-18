import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, GetCommand, PutCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.VIDEOS_TABLE_NAME!;

export type VideoStatus = 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED';

export interface Video {
  videoId: string;
  title: string;
  titleEn?: string;
  description?: string;
  status: VideoStatus;
  uploadedAt: string;
  durationSeconds?: number;
  thumbnailKey?: string;
  manifestKey?: string;
  errorMessage?: string;
}

export async function listVideos(): Promise<Video[]> {
  const { Items } = await client.send(new ScanCommand({ TableName: tableName }));
  const videos = (Items ?? []) as Video[];
  return videos.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export async function getVideo(videoId: string): Promise<Video | undefined> {
  const { Item } = await client.send(new GetCommand({ TableName: tableName, Key: { videoId } }));
  return Item as Video | undefined;
}

export async function createVideo(input: { videoId: string; title: string; titleEn?: string }): Promise<void> {
  const video: Video = {
    videoId: input.videoId,
    title: input.title,
    ...(input.titleEn ? { titleEn: input.titleEn } : {}),
    status: 'UPLOADING',
    uploadedAt: new Date().toISOString(),
  };
  await client.send(new PutCommand({ TableName: tableName, Item: video }));
}

export async function deleteVideo(videoId: string): Promise<void> {
  await client.send(new DeleteCommand({ TableName: tableName, Key: { videoId } }));
}
