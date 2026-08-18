import { Construct } from 'constructs';
import * as fs from 'fs';
import * as path from 'path';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';

export interface CdnConstructProps {
  albDnsName: string;
  outputBucket: s3.Bucket;
}

export class CdnConstruct extends Construct {
  public readonly distribution: cloudfront.Distribution;
  // 署名付きCookieの Key-Pair-Id はPublicKeyのIDを使う(KeyGroupのIDではない)
  public readonly publicKeyId: string;

  constructor(scope: Construct, id: string, props: CdnConstructProps) {
    super(scope, id);

    const { albDnsName, outputBucket } = props;

    const publicKeyPem = fs.readFileSync(
      path.join(__dirname, '../../keys/cloudfront-public-key.pem'),
      'utf-8',
    );
    const publicKey = new cloudfront.PublicKey(this, 'SigningPublicKey', {
      encodedKey: publicKeyPem,
    });
    const keyGroup = new cloudfront.KeyGroup(this, 'SigningKeyGroup', {
      items: [publicKey],
    });
    this.publicKeyId = publicKey.publicKeyId;

    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: new origins.HttpOrigin(albDnsName, {
          protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        // ALBのCognito認証がリダイレクトURIを正しく組み立てられるよう、Hostヘッダーを含め素通しする
        originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER,
      },
      additionalBehaviors: {
        // 動画セグメント配信。S3はOACで非公開のためCloudFront経由以外からは到達不可。
        // さらにKey Groupで署名付きCookieを必須にし、ログイン済みセッションのみ視聴できるようにする
        '/renditions/*': {
          origin: origins.S3BucketOrigin.withOriginAccessControl(outputBucket),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          trustedKeyGroups: [keyGroup],
        },
      },
    });
  }
}
