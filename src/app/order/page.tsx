import type { Metadata } from 'next';
import { CustomerOrder } from '../FlowerOrders';

const title = 'Замовлення квітів | Kvitka Garden';
const description = 'Замовте квіти з доставкою або самовивозом у Kvitka Garden.';

export const metadata: Metadata = {
  metadataBase: new URL('https://orders.kvitka.lviv.ua'),
  title,
  description,
  openGraph: {
    title,
    description,
    url: '/order',
    siteName: 'Kvitka Garden',
    locale: 'uk_UA',
    type: 'website',
    images: [{
      url: 'https://orders.kvitka.lviv.ua/order/opengraph-image.jpg',
      width: 1200,
      height: 630,
      type: 'image/jpeg',
      alt: 'Рожеві й персикові троянди на оливковому тлі. Замовити квіти в Kvitka Garden.',
    }],
  },
  twitter: { card: 'summary_large_image', title, description },
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function OrderPage() {
  return <CustomerOrder bankAccount={process.env.KVITKA_ORDER_IBAN} />;
}
