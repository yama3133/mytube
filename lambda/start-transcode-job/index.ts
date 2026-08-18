import type { S3Event } from 'aws-lambda';
import {
  MediaConvertClient,
  DescribeEndpointsCommand,
  CreateJobCommand,
} from '@aws-sdk/client-mediaconvert';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const dynamoClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

let cachedEndpoint: string | undefined;

async function getMediaConvertClient(): Promise<MediaConvertClient> {
  if (!cachedEndpoint) {
    const discovery = new MediaConvertClient({});
    const { Endpoints } = await discovery.send(new DescribeEndpointsCommand({}));
    cachedEndpoint = Endpoints?.[0]?.Url;
    if (!cachedEndpoint) {
      throw new Error('MediaConvert endpoint discovery failed');
    }
  }
  return new MediaConvertClient({ endpoint: cachedEndpoint });
}

export const handler = async (event: S3Event): Promise<void> => {
  const mediaConvertRoleArn = process.env.MEDIACONVERT_ROLE_ARN!;
  const outputBucket = process.env.OUTPUT_BUCKET!;
  const tableName = process.env.VIDEOS_TABLE_NAME!;

  const mediaConvertClient = await getMediaConvertClient();

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    // アップロード時に `uploads/{videoId}/original.<ext>` の形式でキーを決めている前提
    const match = key.match(/^uploads\/([^/]+)\/original\.[^/.]+$/);
    if (!match) {
      console.warn(`Unexpected object key format, skipping: ${key}`);
      continue;
    }
    const videoId = match[1];
    const outputPrefix = `renditions/${videoId}`;

    await mediaConvertClient.send(
      new CreateJobCommand({
        Role: mediaConvertRoleArn,
        UserMetadata: { videoId },
        Settings: {
          Inputs: [
            {
              FileInput: `s3://${bucket}/${key}`,
              AudioSelectors: {
                'Audio Selector 1': { DefaultSelection: 'DEFAULT' },
              },
            },
          ],
          OutputGroups: [
            {
              Name: 'HLS',
              OutputGroupSettings: {
                Type: 'HLS_GROUP_SETTINGS',
                HlsGroupSettings: {
                  Destination: `s3://${outputBucket}/${outputPrefix}/hls/index`,
                  SegmentLength: 6,
                  MinSegmentLength: 0,
                },
              },
              Outputs: [
                {
                  NameModifier: '_720p',
                  ContainerSettings: { Container: 'M3U8' },
                  VideoDescription: {
                    Width: 1280,
                    Height: 720,
                    CodecSettings: {
                      Codec: 'H_264',
                      H264Settings: {
                        RateControlMode: 'QVBR',
                        MaxBitrate: 4000000,
                      },
                    },
                  },
                  AudioDescriptions: [
                    { CodecSettings: { Codec: 'AAC', AacSettings: { Bitrate: 128000, CodingMode: 'CODING_MODE_2_0', SampleRate: 48000 } } },
                  ],
                },
                {
                  NameModifier: '_480p',
                  ContainerSettings: { Container: 'M3U8' },
                  VideoDescription: {
                    Width: 854,
                    Height: 480,
                    CodecSettings: {
                      Codec: 'H_264',
                      H264Settings: {
                        RateControlMode: 'QVBR',
                        MaxBitrate: 1500000,
                      },
                    },
                  },
                  AudioDescriptions: [
                    { CodecSettings: { Codec: 'AAC', AacSettings: { Bitrate: 96000, CodingMode: 'CODING_MODE_2_0', SampleRate: 48000 } } },
                  ],
                },
              ],
            },
            {
              Name: 'Thumbnail',
              OutputGroupSettings: {
                Type: 'FILE_GROUP_SETTINGS',
                FileGroupSettings: {
                  Destination: `s3://${outputBucket}/${outputPrefix}/thumbnails/thumb`,
                },
              },
              Outputs: [
                {
                  ContainerSettings: { Container: 'RAW' },
                  VideoDescription: {
                    CodecSettings: {
                      Codec: 'FRAME_CAPTURE',
                      FrameCaptureSettings: { FramerateNumerator: 1, FramerateDenominator: 5, MaxCaptures: 1, Quality: 80 },
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
    );

    await dynamoClient.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { videoId },
        UpdateExpression: 'SET #status = :status',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':status': 'PROCESSING' },
      }),
    );
  }
};
