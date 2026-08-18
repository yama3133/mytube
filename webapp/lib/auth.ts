import crypto from 'crypto';
import { CognitoJwtVerifier } from 'aws-jwt-verify';

const domainBaseUrl = process.env.COGNITO_DOMAIN_BASE_URL!;
const clientId = process.env.COGNITO_CLIENT_ID!;
const userPoolId = process.env.COGNITO_USER_POOL_ID!;
// CloudFront→ALB間でHostヘッダーが引き継がれずアプリからは内部アドレスしか見えないため、
// リクエストから逆算せずデプロイ時に確定するCloudFrontドメイン(APP_ORIGIN)を使う
const appOrigin = process.env.APP_ORIGIN!;

// Cognitoの実値はDockerビルド時点では存在せず、ECSタスクの実行時にのみ環境変数として渡される。
// モジュール読み込み時に生成すると`next build`(イメージビルド中)がクラッシュするため遅延生成する
let verifier: ReturnType<typeof CognitoJwtVerifier.create> | undefined;
function getVerifier() {
  if (!verifier) {
    verifier = CognitoJwtVerifier.create({ userPoolId, tokenUse: 'id', clientId });
  }
  return verifier;
}

export const SESSION_COOKIE_NAME = 'session';
export const PKCE_VERIFIER_COOKIE_NAME = 'pkce_verifier';
export const CALLBACK_PATH = '/auth/callback';

export async function verifySession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await getVerifier().verify(token);
    return true;
  } catch {
    return false;
  }
}

export function getAppUrl(path: string): URL {
  return new URL(path, appOrigin);
}

function base64url(input: Buffer): string {
  return input.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ECS(NAT Gatewayなし)からCognitoのHosted UI/OAuthドメインに到達できないため、
// トークン交換はブラウザから直接行う。クライアントシークレットの代わりにPKCEで保護する
export function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

export function buildAuthorizeUrl(codeChallenge: string, state: string): string {
  const url = new URL(`${domainBaseUrl}/oauth2/authorize`);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email');
  url.searchParams.set('redirect_uri', getAppUrl(CALLBACK_PATH).toString());
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}
