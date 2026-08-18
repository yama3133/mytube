import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { getLocale } from "@/lib/locale";
import { getDictionary } from "@/lib/i18n";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "mytube",
  description: "Personal video library",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const dict = getDictionary(locale);

  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <header className="site-header">
          <Link href="/" className="site-title">
            {dict.appName}
          </Link>
          <div className="site-header-actions">
            <Link href="/upload" className="button">
              {dict.upload}
            </Link>
            <LocaleSwitcher locale={locale} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
