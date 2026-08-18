import { listVideos } from '@/lib/dynamodb';
import { VideoCard } from '@/components/VideoCard';
import { getLocale } from '@/lib/locale';
import { getDictionary } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [videos, locale] = await Promise.all([listVideos(), getLocale()]);
  const dict = getDictionary(locale);

  return (
    <main className="page">
      {videos.length === 0 ? (
        <p>{dict.noVideos}</p>
      ) : (
        <div className="video-grid">
          {videos.map((video) => (
            <VideoCard key={video.videoId} video={video} dict={dict} locale={locale} />
          ))}
        </div>
      )}
    </main>
  );
}
