import { cookies } from 'next/headers';
import type { Locale } from './i18n';
import { LOCALE_COOKIE_NAME } from './locale-constants';

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get(LOCALE_COOKIE_NAME)?.value === 'en' ? 'en' : 'ja';
}
