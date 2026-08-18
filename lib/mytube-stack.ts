import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { NetworkConstruct } from './constructs/network-construct';
import { StorageConstruct } from './constructs/storage-construct';
import { MediaPipelineConstruct } from './constructs/media-pipeline-construct';
import { ComputeConstruct } from './constructs/compute-construct';
import { CdnConstruct } from './constructs/cdn-construct';
import { AuthConstruct } from './constructs/auth-construct';

export class MytubeStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const network = new NetworkConstruct(this, 'Network');

    const storage = new StorageConstruct(this, 'Storage');

    new MediaPipelineConstruct(this, 'MediaPipeline', {
      ingestBucket: storage.ingestBucket,
      outputBucket: storage.outputBucket,
      videosTable: storage.videosTable,
    });

    // ALB自体とCloudFrontは先に組み、Cognito(Auth)はCloudFrontのドメインが確定してから作る。
    // ECSサービス/リスナーはさらにその後(Authの情報が必要なため)deployService()で構築する
    const compute = new ComputeConstruct(this, 'Compute', { vpc: network.vpc });

    const cdn = new CdnConstruct(this, 'Cdn', {
      albDnsName: compute.alb.loadBalancerDnsName,
      outputBucket: storage.outputBucket,
    });

    const auth = new AuthConstruct(this, 'Auth', {
      callbackDomain: cdn.distribution.distributionDomainName,
    });

    compute.deployService({
      videosTable: storage.videosTable,
      ingestBucket: storage.ingestBucket,
      outputBucket: storage.outputBucket,
      cognitoEnv: {
        // CloudFront(ドメイン)→ALB(HTTP)の経路でHostヘッダーが正しく引き継がれない構成のため、
        // リクエストから逆算せずアプリの公開originを既知の値として直接渡す
        APP_ORIGIN: `https://${cdn.distribution.distributionDomainName}`,
        COGNITO_DOMAIN_BASE_URL: auth.userPoolDomain.baseUrl(),
        COGNITO_CLIENT_ID: auth.userPoolClient.userPoolClientId,
        COGNITO_USER_POOL_ID: auth.userPool.userPoolId,
      },
      cloudFrontKeyPairId: cdn.publicKeyId,
    });

    new cdk.CfnOutput(this, 'SiteUrl', {
      value: `https://${cdn.distribution.distributionDomainName}`,
    });
  }
}
