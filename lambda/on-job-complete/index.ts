import type { EventBridgeEvent } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const dynamoClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

interface MediaConvertJobStateChangeDetail {
  status: 'COMPLETE' | 'ERROR';
  userMetadata?: { videoId?: string };
  errorMessage?: string;
  outputGroupDetails?: Array<{
    outputDetails?: Array<{ durationInMs?: number }>;
  }>;
}

export const handler = async (
  event: EventBridgeEvent<'MediaConvert Job State Change', MediaConvertJobStateChangeDetail>,
): Promise<void> => {
  const tableName = process.env.VIDEOS_TABLE_NAME!;
  const detail = event.detail;
  const videoId = detail.userMetadata?.videoId;

  if (!videoId) {
    console.warn('videoId missing from job UserMetadata, skipping', JSON.stringify(event));
    return;
  }

  if (detail.status === 'ERROR') {
    await dynamoClient
      .send(
        new UpdateCommand({
          TableName: tableName,
          Key: { videoId },
          // UpdateItemは対象が存在しないと新規作成してしまうため、処理中に削除された動画が復活しないようガードする
          ConditionExpression: 'attribute_exists(videoId)',
          UpdateExpression: 'SET #status = :status, errorMessage = :error',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':status': 'FAILED',
            ':error': detail.errorMessage ?? 'unknown MediaConvert error',
          },
        }),
      )
      .catch((error) => {
        if (error.name !== 'ConditionalCheckFailedException') throw error;
      });
    return;
  }

  // ジョブ作成時にDestinationとして自分で指定したプレフィックスなので、出力パスはバケット内の相対キーとして決定的に定まる
  // (outputGroupDetails.playlistFilePathsは`s3://bucket/...`という完全URIで返ってくるため、それをそのまま保存すると再生時のパスが壊れる)
  const durationMs = detail.outputGroupDetails?.[0]?.outputDetails?.[0]?.durationInMs ?? 0;

  await dynamoClient
    .send(
      new UpdateCommand({
        TableName: tableName,
        Key: { videoId },
        // UpdateItemは対象が存在しないと新規作成してしまうため、処理中に削除された動画が復活しないようガードする
        ConditionExpression: 'attribute_exists(videoId)',
        UpdateExpression:
          'SET #status = :status, manifestKey = :manifestKey, thumbnailKey = :thumbnailKey, durationSeconds = :duration',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':status': 'READY',
          ':manifestKey': `renditions/${videoId}/hls/index.m3u8`,
          ':thumbnailKey': `renditions/${videoId}/thumbnails/thumb.0000000.jpg`,
          ':duration': Math.round(durationMs / 1000),
        },
      }),
    )
    .catch((error) => {
      if (error.name !== 'ConditionalCheckFailedException') throw error;
    });
};
