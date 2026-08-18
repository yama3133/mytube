import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createVideo } from '@/lib/dynamodb';
import { createUploadUrl } from '@/lib/s3';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const title: string = body.title;
  const titleEn: string | undefined = body.titleEn || undefined;
  const extension: string = body.extension;
  const contentType: string = body.contentType;

  if (!title || !extension || !contentType) {
    return NextResponse.json({ error: 'title, extension, contentType are required' }, { status: 400 });
  }

  const videoId = randomUUID();
  const uploadUrl = await createUploadUrl(videoId, extension, contentType);
  await createVideo({ videoId, title, titleEn });

  return NextResponse.json({ videoId, uploadUrl });
}
