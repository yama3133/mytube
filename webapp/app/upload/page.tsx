import { UploadForm } from '@/components/UploadForm';
import { getLocale } from '@/lib/locale';
import { getDictionary } from '@/lib/i18n';

export default async function UploadPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);

  return (
    <main className="page">
      <h1>{dict.uploadTitle}</h1>
      <UploadForm dict={dict} />
    </main>
  );
}
