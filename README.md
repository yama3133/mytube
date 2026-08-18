# mytube

A personal, self-hosted YouTube-like video library built entirely on AWS. Upload a video, it gets transcoded to HLS automatically, and you can watch it from anywhere — but only you can log in.

**Live architecture, not a toy**: this repo is the actual infrastructure-as-code and application behind a deployed personal project, including the real fixes that came out of testing it end-to-end on AWS (ARM64 task definitions, IAM permission gaps, CloudFront signed-cookie policy quirks, etc. — see commit history / code comments).

## Why single-user only

This app intentionally does **not** support other people uploading or creating accounts. That's a deliberate scope decision, not a missing feature:

- Allowing arbitrary third-party uploads would likely bring the service into scope of Japan's Telecommunications Business Act (電気通信事業法) and the Act on the Limitation of Liability for Damages of Specified Telecommunications Service Providers (情報流通プラットフォーム対処法), which impose registration and takedown-handling obligations on communication-mediating / user-generated-content platforms.
- Keeping it strictly private and single-user keeps video storage within the "private use" reproduction exception (著作権法30条) of Japanese copyright law, which does not extend to public transmission (公衆送信).

Self-signup is disabled in Cognito; the single user account is created manually via the AWS CLI (`admin-create-user` / `admin-set-user-password`).

## Architecture

```
Browser ──HTTPS──> CloudFront ──HTTP──> ALB ──> ECS Fargate (Next.js)
                       │                              │
                       │ (signed cookies)              ├─ DynamoDB (video metadata)
                       ▼                              ├─ S3 (upload bucket, presigned PUT)
                  S3 (output bucket, OAC)              └─ Cognito (PKCE login, public client)
                  video segments (HLS)

S3 upload ─(ObjectCreated)─> Lambda ─> MediaConvert ─(job complete)─> EventBridge ─> Lambda ─> DynamoDB
```

- **Compute**: ECS Fargate (ARM64) behind an Application Load Balancer, fronted by CloudFront. No NAT Gateway — the VPC uses Gateway/Interface endpoints (S3, DynamoDB, ECR, CloudWatch Logs, Cognito IDP, Secrets Manager) for private-subnet egress instead, to avoid the fixed monthly cost.
- **Auth**: Amazon Cognito, authorization-code + PKCE flow. Token exchange happens client-side (in the browser) because the Fargate task has no internet egress to reach Cognito's Hosted UI/OAuth domain — only JWT verification (via the Cognito IDP VPC endpoint) happens server-side.
- **Video pipeline**: S3 (raw upload, presigned PUT) → Lambda → MediaConvert (HLS, 720p/480p + thumbnail) → S3 (output) → CloudFront, gated by CloudFront signed cookies (custom policy, since the canned-policy wildcard form doesn't actually match sub-paths).
- **IaC**: AWS CDK (TypeScript), single stack, several constructs (network / storage / media pipeline / compute / cdn / auth).
- **App**: Next.js 16 (App Router), i18n (ja/en) via a cookie-based locale switch, dark theme.

## Not implemented (by design)

- Multi-user upload / accounts (see above)
- Content ID–style copyright fingerprinting
- Ad serving

## Local development

```bash
cd webapp
npm install
npm run dev
```

Requires the env vars listed in `lib/constructs/compute-construct.ts` (Cognito, DynamoDB table name, S3 bucket names, CloudFront key pair) to talk to real AWS resources.

## Deploy

```bash
npm install
npx cdk deploy
```

You'll need to generate an RSA key pair for CloudFront signed cookies yourself and store the private key in Secrets Manager as `mytube/cloudfront-signing-key` before the app can serve video — see `lib/constructs/cdn-construct.ts`.

## License

MIT
