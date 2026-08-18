'use client';

import { useEffect, useState } from 'react';

export default function CallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const rawState = params.get('state') ?? '/';
        // オープンリダイレクト対策: 同一オリジンの相対パスのみ許可
        const redirectPath = rawState.startsWith('/') ? rawState : '/';

        if (!code) throw new Error('認可コードがない');

        const verifierMatch = document.cookie.match(/(?:^|; )pkce_verifier=([^;]*)/);
        const codeVerifier = verifierMatch ? decodeURIComponent(verifierMatch[1]) : null;
        if (!codeVerifier) throw new Error('PKCE検証用のCookieが見つからない(有効期限切れの可能性)');

        const configRes = await fetch('/api/auth/config');
        const { domainBaseUrl, clientId } = await configRes.json();

        // ECS(NAT Gatewayなし)からはCognitoのHosted UI/OAuthドメインに到達できないため、
        // トークン交換はブラウザから直接Cognitoへ行う
        const tokenRes = await fetch(`${domainBaseUrl}/oauth2/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: clientId,
            code,
            redirect_uri: `${window.location.origin}/auth/callback`,
            code_verifier: codeVerifier,
          }),
        });
        if (!tokenRes.ok) throw new Error(`トークン交換に失敗: ${tokenRes.status}`);
        const { id_token: idToken } = await tokenRes.json();

        const sessionRes = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        if (!sessionRes.ok) throw new Error('セッション確立に失敗');

        window.location.href = redirectPath;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  return (
    <main className="page">
      {error ? <p className="error">ログインに失敗した: {error}</p> : <p>ログイン処理中…</p>}
    </main>
  );
}
