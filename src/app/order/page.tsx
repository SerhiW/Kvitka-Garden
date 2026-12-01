import type { Metadata } from 'next';
import { CustomerOrder } from '../FlowerOrders';

export const metadata: Metadata = {
  title: 'Замовлення квітів | Kvitka Garden',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function OrderPage() {
  return <CustomerOrder bankAccount={process.env.KVITKA_ORDER_IBAN} />;
}
