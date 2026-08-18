import { getSignedCookies, type CloudfrontSignedCookiesOutput } from '@aws-sdk/cloudfront-signer';

const keyPairId = process.env.CLOUDFRONT_KEY_PAIR_ID!;
const privateKey = process.env.CLOUDFRONT_PRIVATE_KEY!;
const appOrigin = process.env.APP_ORIGIN!;

export const SESSION_MAX_AGE_SECONDS = 60 * 60;

// /renditions/* (動画本体)はCloudFrontのKey Groupで署名付きCookieを必須にしている。
// セッション確立時にセッションCookieと同じ有効期限で発行する。
// 注意: url+dateLessThan の「canned policy」形式はワイルドカードのResourceマッチングに対応していない
// (実際にAccessDeniedになることを確認済み)ため、Resourceにワイルドカードを含むカスタムポリシーを明示的に組み立てる
export function createVideoAccessCookies(): CloudfrontSignedCookiesOutput {
  const dateLessThan = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const policy = JSON.stringify({
    Statement: [
      {
        Resource: `${appOrigin}/renditions/*`,
        Condition: { DateLessThan: { 'AWS:EpochTime': dateLessThan } },
      },
    ],
  });
  return getSignedCookies({ keyPairId, privateKey, policy });
}
