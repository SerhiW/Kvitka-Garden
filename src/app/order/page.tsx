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
  },
  twitter: { card: 'summary_large_image', title, description },
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function OrderPage() {
  return <CustomerOrder bankAccount={process.env.KVITKA_ORDER_IBAN} />;
}
