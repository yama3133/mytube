import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getVideo } from '@/lib/dynamodb';
import { HlsPlayer } from '@/components/HlsPlayer';
import { ProcessingStatus } from '@/components/ProcessingStatus';
import { DeleteVideoButton } from '@/components/DeleteVideoButton';
import { getLocale } from '@/lib/locale';
import { getDictionary } from '@/lib/i18n';
import { displayTitle } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function WatchPage({ params }: { params: Promise<{ videoId: string }> }) {
  const { videoId } = await params;
  const [video, locale] = await Promise.all([getVideo(videoId), getLocale()]);
  if (!video) notFound();
  const dict = getDictionary(locale);

  const titleRow = (
    <div className="watch-title-row">
      <h1 className="watch-title">{displayTitle(video, locale)}</h1>
      <DeleteVideoButton videoId={video.videoId} confirmLabel={dict.deleteConfirm} className="button-outline" redirectTo="/">
        {dict.delete}
      </DeleteVideoButton>
    </div>
  );

  return (
    <main className="page">
      <Link href="/" className="back-link">
        {dict.backToLibrary}
      </Link>
      {video.status === 'READY' && video.manifestKey ? (
        <>
          <HlsPlayer src={`/${video.manifestKey}`} />
          {titleRow}
        </>
      ) : (
        <>
          {titleRow}
          <ProcessingStatus videoId={video.videoId} status={video.status} dict={dict} />
        </>
      )}
    </main>
  );
}
