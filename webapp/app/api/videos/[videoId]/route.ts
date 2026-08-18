import { NextRequest, NextResponse } from 'next/server';
import { getVideo, deleteVideo } from '@/lib/dynamodb';
import { deleteVideoObjects } from '@/lib/s3';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const video = await getVideo(videoId);
  if (!video) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  return NextResponse.json(video);
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const video = await getVideo(videoId);
  if (!video) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  await deleteVideoObjects(videoId);
  await deleteVideo(videoId);
  return NextResponse.json({ ok: true });
}
