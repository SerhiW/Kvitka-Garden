import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';

const baseUrl = 'https://kvitka-garden.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),

  title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka.garden',
  description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
  keywords: [
  'квіти винники',
  'доставка квітів винники',
  'купити квіти винники',
  'троянди львів',
  'доставка квітів львів',
  'букет троянд',
  'Kvitka.garden',
],
  authors: [{ name: 'Kvitka.garden' }],
  
  openGraph: {
    title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka.garden',
    description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
    url: '/',
    siteName: 'Kvitka.garden',
    locale: 'uk_UA',
    type: 'website',
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Квіти та букети у Винниках  та у Львові з доставкою | Kvitka.garden',
    description: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
  },

  robots: {
    index: true,
    follow: true,
  },
};

const GA_MEASUREMENT_ID = 'G-P0ZSB3GYB5';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uk">
      <head>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
            document.addEventListener('click', function(e) {
              var el = e.target instanceof Element && e.target.closest('a,button');
              if (!el) return;
              var href = el.getAttribute('href') || '';
              var channel = href.startsWith('tel:') ? 'phone' :
                href.startsWith('viber:') ? 'viber' :
                href.startsWith('https://t.me/') ? 'telegram' :
                href.startsWith('https://www.instagram.com/') ? 'instagram' : '';
              if (channel) gtag('event','contact_click',{method:channel});
              else if (el.matches('.buy-now')) gtag('event','bouquet_buy_click');
              else if (el.textContent.trim().startsWith('Замовити схожий')) gtag('event','similar_bouquet_click');
            }, true);
          `}
        </Script>
      </head>
      <body>{children}</body>
    </html>
  );
}