import { Metadata } from 'next';
import HomeContent from './HomePage'; 

export const metadata: Metadata = {
  title: ' Квіти та букети у Винниках і Львові з доставкою | Kvitka.garden',
  description: 'Доставка свіжих троянд по Львову та передмістю прямо з власних теплиць. Замовляйте вишукані букети онлайн або завітайте до кав’ярні-квіткарні Kvitka coffee & flowers.',
  keywords: [
    'доставка квітів львів',
    'купити троянди львів',
    'троянди від виробника львів',
    'квіти трак глинянський',
    'букети троянд львів',
    'Kvitka.garden',
    'kvitka coffee and flowers'
  ],
  authors: [{ name: 'Kvitka.garden' }],
  metadataBase: new URL('https://www.kvitka.lviv.ua'), 
  alternates: {
    canonical: 'https://www.kvitka.lviv.ua/',
  },
  openGraph: {
    title: 'Квіти з доставкою у Винники, Львів, Підбірці, Лисиничі і на Тракт Глинянський. Власні троянди з теплиць.',
    description: 'Власні теплиці • Завжди свіжий зріз • Доставка по Львову та передмістю. Замовляйте авторські букети онлайн.',
    url: 'https://www.kvitka.lviv.ua',
    siteName: 'Kvitka.garden',
    locale: 'uk_UA',
    type: 'website',
    images: [
      {
        url: '/logo.png', 
        width: 1200,
        height: 630,
        alt: 'Kvitka.garden — Свіжі троянди у Львові',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Florist',
  name: 'Kvitka.garden',
  image: 'https://www.kvitka.lviv.ua/logo.png',
  '@id': 'https://www.kvitka.lviv.ua',
  url: 'https://www.kvitka.lviv.ua',
  telephone: '+380989238294',
  areaServed: ['Винники', 'Лисиничі', 'Підбірці', 'Тракт Глинянський', 'Львів'],
  priceRange: '₴₴',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'вул. Тракт Глинянський, 1Е',
    addressLocality: 'Лисиничі', addressRegion: 'Львівська область',

    addressCountry: 'UA',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 49.8432776,
    longitude: 24.1081737,
  },
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday'
    ],
    opens: '08:00',
    closes: '20:00',
  },
  sameAs: [
    'https://t.me/Serhii_Babii',
    'https://maps.app.goo.gl/zsJRBTYbdnb8UMhWA'
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeContent />
    </>
  );
}
