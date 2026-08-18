'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { VideoStatus } from '@/lib/dynamodb';
import type { Dictionary } from '@/lib/i18n';

export function ProcessingStatus({
  videoId,
  status,
  dict,
}: {
  videoId: string;
  status: VideoStatus;
  dict: Dictionary;
}) {
  const router = useRouter();

  useEffect(() => {
    if (status === 'READY' || status === 'FAILED') return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/videos/${videoId}`);
      if (!res.ok) return;
      const video = await res.json();
      if (video.status !== status) router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [videoId, status, router]);

  if (status === 'FAILED') return <p className="error">{dict.processingFailed}</p>;
  return <p>{dict.processingMessage}</p>;
}
