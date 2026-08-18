import Link from 'next/link';
import type { Video } from '@/lib/dynamodb';
import type { Dictionary, Locale } from '@/lib/i18n';
import { formatDuration, formatRelativeTime, displayTitle } from '@/lib/format';
import { DeleteVideoButton } from '@/components/DeleteVideoButton';

export function VideoCard({ video, dict, locale }: { video: Video; dict: Dictionary; locale: Locale }) {
  const isReady = video.status === 'READY';

  const statusLabel: Record<Video['status'], string> = {
    UPLOADING: dict.statusUploading,
    PROCESSING: dict.statusProcessing,
    READY: '',
    FAILED: dict.statusFailed,
  };

  const title = displayTitle(video, locale);

  const thumbSrc = video.thumbnailKey
    ? video.thumbnailKey.startsWith('data:')
      ? video.thumbnailKey
      : `/${video.thumbnailKey}`
    : null;

  const card = (
    <div className="video-card">
      <div className="video-card-thumb">
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbSrc} alt={title} />
        ) : (
          <div className="video-card-thumb-placeholder">{statusLabel[video.status]}</div>
        )}
        {isReady && video.durationSeconds ? (
          <span className="video-card-duration">{formatDuration(video.durationSeconds)}</span>
        ) : null}
        <DeleteVideoButton videoId={video.videoId} confirmLabel={dict.deleteConfirm} className="video-card-delete">
          ×
        </DeleteVideoButton>
      </div>
      <div className="video-card-title">{title}</div>
      <div className="video-card-meta">{formatRelativeTime(video.uploadedAt, locale)}</div>
    </div>
  );

  return isReady ? <Link href={`/watch/${video.videoId}`}>{card}</Link> : card;
}
