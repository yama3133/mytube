import { Construct } from 'constructs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { RemovalPolicy, Aws } from 'aws-cdk-lib';

export interface AuthConstructProps {
  // アプリ(ブラウザ側で行うOAuthコールバック)が実際にアクセスするドメイン(CloudFrontのドメイン)
  callbackDomain: string;
}

export class AuthConstruct extends Construct {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly userPoolDomain: cognito.UserPoolDomain;

  constructor(scope: Construct, id: string, props: AuthConstructProps) {
    super(scope, id);

    // 自分専用アプリのためセルフサインアップは無効化。ユーザーは手動で1件だけ作成する
    this.userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.userPoolDomain = this.userPool.addDomain('Domain', {
      cognitoDomain: { domainPrefix: `mytube-${Aws.ACCOUNT_ID}` },
    });

    // トークン交換はECSタスク(NAT Gatewayなし)からではなくブラウザから直接行うため、
    // クライアントシークレットを持たないパブリッククライアント+PKCEで構成する
    this.userPoolClient = this.userPool.addClient('WebClient', {
      generateSecret: false,
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID, cognito.OAuthScope.EMAIL],
        callbackUrls: [`https://${props.callbackDomain}/auth/callback`],
        logoutUrls: [`https://${props.callbackDomain}/`],
      },
    });
  }
}
