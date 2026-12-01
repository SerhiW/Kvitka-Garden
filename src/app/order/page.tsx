import type { Metadata } from 'next';
import { CustomerOrder } from '../FlowerOrders';

export const metadata: Metadata = {
  title: 'Замовлення квітів | Kvitka Garden',
  robots: { index: false, follow: false },
};

export default CustomerOrder;
