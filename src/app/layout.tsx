import type { Metadata } from 'next';
import Analytics from './Analytics';
import './globals.css';

const baseUrl = 'https://kvitka-garden.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),

  title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka Garden',
  description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
  keywords: [
  'квіти винники',
  'доставка квітів винники',
  'купити квіти винники',
  'троянди львів',
  'доставка квітів львів',
  'букет троянд',
  'kvitka garden',
],
  authors: [{ name: 'KVITKA GARDEN' }],
  
  openGraph: {
    title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka Garden',
    description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
    url: '/',
    siteName: 'KVITKA GARDEN',
    locale: 'uk_UA',
    type: 'website',
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka Garden',
    description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
  },

  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uk">
      <body><Analytics />{children}</body>
    </html>
  );
}