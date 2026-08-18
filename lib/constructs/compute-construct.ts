import { Construct } from 'constructs';
import * as path from 'path';
import { Stack } from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';

const CONTAINER_PORT = 3000;

export interface ComputeConstructProps {
  vpc: ec2.Vpc;
}

export interface DeployServiceProps {
  videosTable: dynamodb.Table;
  ingestBucket: s3.Bucket;
  outputBucket: s3.Bucket;
  // 認証(Cognitoの認可コード交換)はALBではなくアプリ自身(Next.jsのproxy.ts+ブラウザ側)で行う。
  // ALBのauthenticate-cognitoアクションはHTTPSリスナーでしか使えず、カスタムドメイン(ACM証明書)なしでは組めないため
  cognitoEnv: Record<string, string>;
  cloudFrontKeyPairId: string;
}

export class ComputeConstruct extends Construct {
  public readonly alb: elbv2.ApplicationLoadBalancer;
  private readonly vpc: ec2.Vpc;
  private readonly cluster: ecs.Cluster;
  private readonly albSg: ec2.SecurityGroup;

  constructor(scope: Construct, id: string, props: ComputeConstructProps) {
    super(scope, id);

    this.vpc = props.vpc;
    this.cluster = new ecs.Cluster(this, 'Cluster', { vpc: this.vpc });

    this.albSg = new ec2.SecurityGroup(this, 'AlbSg', { vpc: this.vpc, allowAllOutbound: true });
    // TODO: CloudFrontのマネージドプレフィックスリストに絞ることを検討(現状は簡易的に全開放)
    this.albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80));

    this.alb = new elbv2.ApplicationLoadBalancer(this, 'Alb', {
      vpc: this.vpc,
      internetFacing: true,
      securityGroup: this.albSg,
    });
  }

  // CloudFront/Authの情報が確定した後に呼び出し、実際にコンテナを起動するリスナー・サービスを構築する
  public deployService(props: DeployServiceProps): void {
    const { videosTable, ingestBucket, outputBucket, cognitoEnv, cloudFrontKeyPairId } = props;

    const cloudFrontSigningSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      'CloudFrontSigningSecretRef',
      'mytube/cloudfront-signing-key',
    );

    const taskDefinition = new ecs.FargateTaskDefinition(this, 'TaskDef', {
      cpu: 256,
      memoryLimitMiB: 512,
      // Apple SiliconのローカルDockerでビルドするとarm64イメージになるため、Fargate側もARM64に合わせる
      // (デフォルトのX86_64のままだと "exec format error" でコンテナが起動できない)
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.ARM64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });

    taskDefinition.addContainer('WebContainer', {
      image: ecs.ContainerImage.fromAsset(path.join(__dirname, '../../webapp')),
      portMappings: [{ containerPort: CONTAINER_PORT }],
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'mytube-web' }),
      environment: {
        VIDEOS_TABLE_NAME: videosTable.tableName,
        INGEST_BUCKET_NAME: ingestBucket.bucketName,
        OUTPUT_BUCKET_NAME: outputBucket.bucketName,
        PORT: String(CONTAINER_PORT),
        // Fargateはタスクロールの認証情報は自動注入するが、リージョンはSDKのデフォルトプロバイダチェーンに乗らないため明示する
        AWS_REGION: Stack.of(this).region,
        CLOUDFRONT_KEY_PAIR_ID: cloudFrontKeyPairId,
        ...cognitoEnv,
      },
      secrets: {
        CLOUDFRONT_PRIVATE_KEY: ecs.Secret.fromSecretsManager(cloudFrontSigningSecret),
      },
    });

    videosTable.grantReadWriteData(taskDefinition.taskRole);
    ingestBucket.grantWrite(taskDefinition.taskRole);
    // grantWrite/grantDeleteはオブジェクトレベルの権限のみで、削除時のListObjectsV2に必要なs3:ListBucket(バケットレベル)は
    // grantReadに含まれる。ListBucketが欠けると403で削除が失敗する
    ingestBucket.grantRead(taskDefinition.taskRole);
    ingestBucket.grantDelete(taskDefinition.taskRole);
    outputBucket.grantRead(taskDefinition.taskRole);
    outputBucket.grantDelete(taskDefinition.taskRole);

    const service = new ecs.FargateService(this, 'Service', {
      cluster: this.cluster,
      taskDefinition,
      desiredCount: 1,
      // NAT Gatewayを置かないためタスクはプライベートサブネットに配置し、ECR/CloudWatch LogsはVPCエンドポイント経由で到達する
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      // タスクが起動失敗を繰り返す場合に早期に検知してロールバックする(既定だと検知までに数時間かかりうる)
      circuitBreaker: { rollback: true },
      minHealthyPercent: 0,
    });

    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'TargetGroup', {
      vpc: this.vpc,
      port: CONTAINER_PORT,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [service],
      // '/'はproxy.tsの認証ゲートを通るため未ログイン状態だと302になりヘルスチェックが失敗する。認証を通さない専用パスを使う
      healthCheck: { path: '/api/health' },
    });

    service.connections.allowFrom(this.albSg, ec2.Port.tcp(CONTAINER_PORT));

    this.alb.addListener('Listener', {
      port: 80,
      defaultAction: elbv2.ListenerAction.forward([targetGroup]),
    });
  }
}
