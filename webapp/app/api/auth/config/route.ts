import { NextResponse } from 'next/server';

// NEXT_PUBLIC_*はビルド時に埋め込まれるが、Cognitoの値はDockerビルド後(デプロイ時)にしか確定しないため、
// 実行時にprocess.envから読んでブラウザに渡す
export async function GET() {
  return NextResponse.json({
    domainBaseUrl: process.env.COGNITO_DOMAIN_BASE_URL,
    clientId: process.env.COGNITO_CLIENT_ID,
  });
}
