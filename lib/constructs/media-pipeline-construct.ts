import { Construct } from 'constructs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { Duration } from 'aws-cdk-lib';
import * as path from 'path';

export interface MediaPipelineConstructProps {
  ingestBucket: s3.Bucket;
  outputBucket: s3.Bucket;
  videosTable: dynamodb.Table;
}

export class MediaPipelineConstruct extends Construct {
  constructor(scope: Construct, id: string, props: MediaPipelineConstructProps) {
    super(scope, id);

    const { ingestBucket, outputBucket, videosTable } = props;

    const mediaConvertRole = new iam.Role(this, 'MediaConvertRole', {
      assumedBy: new iam.ServicePrincipal('mediaconvert.amazonaws.com'),
    });
    ingestBucket.grantRead(mediaConvertRole);
    outputBucket.grantWrite(mediaConvertRole);

    const startTranscodeJobFn = new nodejs.NodejsFunction(this, 'StartTranscodeJobFn', {
      entry: path.join(__dirname, '../../lambda/start-transcode-job/index.ts'),
      runtime: lambda.Runtime.NODEJS_24_X,
      timeout: Duration.seconds(30),
      environment: {
        MEDIACONVERT_ROLE_ARN: mediaConvertRole.roleArn,
        OUTPUT_BUCKET: outputBucket.bucketName,
        VIDEOS_TABLE_NAME: videosTable.tableName,
      },
    });
    startTranscodeJobFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['mediaconvert:CreateJob', 'mediaconvert:DescribeEndpoints'],
        resources: ['*'],
      }),
    );
    startTranscodeJobFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['iam:PassRole'],
        resources: [mediaConvertRole.roleArn],
      }),
    );
    videosTable.grantWriteData(startTranscodeJobFn);

    ingestBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(startTranscodeJobFn),
      { prefix: 'uploads/' },
    );

    const onJobCompleteFn = new nodejs.NodejsFunction(this, 'OnJobCompleteFn', {
      entry: path.join(__dirname, '../../lambda/on-job-complete/index.ts'),
      runtime: lambda.Runtime.NODEJS_24_X,
      timeout: Duration.seconds(15),
      environment: {
        VIDEOS_TABLE_NAME: videosTable.tableName,
      },
    });
    videosTable.grantWriteData(onJobCompleteFn);

    new events.Rule(this, 'MediaConvertJobStateChangeRule', {
      eventPattern: {
        source: ['aws.mediaconvert'],
        detailType: ['MediaConvert Job State Change'],
        detail: { status: ['COMPLETE', 'ERROR'] },
      },
      targets: [new targets.LambdaFunction(onJobCompleteFn)],
    });
  }
}
