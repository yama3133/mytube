'use client';

import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/i18n';
import { LOCALE_COOKIE_NAME } from '@/lib/locale-constants';

export function LocaleSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();

  function switchTo(next: Locale) {
    document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000`;
    router.refresh();
  }

  return (
    <div className="locale-switcher">
      <button onClick={() => switchTo('ja')} disabled={locale === 'ja'}>
        日本語
      </button>
      <button onClick={() => switchTo('en')} disabled={locale === 'en'}>
        English
      </button>
    </div>
  );
}
