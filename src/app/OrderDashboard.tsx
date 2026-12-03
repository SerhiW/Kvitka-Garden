import { useState } from 'react';
import { channels, customerTypes, payments, type Order } from './flower-order-fields';

export const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' });
export const total = (details: Order['details']) => details.orderTotal || details.deliveryFee
  ? (Math.round(Number(details.orderTotal?.replace(',', '.') || 0) * 100) +
    Math.round(Number(details.deliveryFee?.replace(',', '.') || 0) * 100)) / 100 : null;
export const balance = (order: Order) => {
  const sum = total(order.details);
  if (order.payment === 'paid') return 0;
  return sum === null ? null : Math.max(0, (Math.round(sum * 100) - Math.round((order.advance ?? 0) * 100)) / 100);
};
export const orderNumber = (order: Order) => order.order_number?.toString().padStart(4, '0') ?? order.id.slice(0, 8);
export const displayDate = (date: string) => date.split('-').reverse().join('.');

export type Daily = Pick<Order, 'stage' | 'channel' | 'customer_type'> & {
  day: string; hour: string; method: string; orders: number; priced: number; sales: number;
};

export function OrderSummary({ order }: { order: Order }) {
  const { details } = order;
  const amount = total(details);
  const remaining = balance(order);
  return <dl className="ko-summary">
    {[
      ['Номер', '№' + orderNumber(order)],
      ['Створено', order.created_at && new Date(order.created_at).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })],
      ['Дата та час', [details.date && displayDate(details.date), details.time].filter(Boolean).join(' · ')],
      ['Замовник', details.name],
      ['Телефон замовника', details.phone && <a href={'tel:' + details.phone}>{details.phone}</a>],
      ['Спосіб отримання', details.method === 'delivery' ? 'Доставка' : details.method === 'pickup' ? 'Самовивіз' : ''],
      ['Отримувач', details.recipientType === 'self' ? 'Замовник' : details.recipient],
      ['Телефон отримувача', details.recipientPhone && <a href={'tel:' + details.recipientPhone}>{details.recipientPhone}</a>],
      ['Адреса', [details.address, details.addressExtra].filter(Boolean).join(', ')],
      ['Карта', details.mapPin && <a href={details.mapPin} target="_blank" rel="noreferrer">Відкрити карту</a>],
      ['Букет', details.bouquet],
      ['Фото букета', details.bouquetPhoto &&
        // eslint-disable-next-line @next/next/no-img-element
        <img src={details.bouquetPhoto} alt="Фото букета" width={160} />],
      ['Бюджет від', details.budgetMin && money.format(Number(details.budgetMin))],
      ['Бюджет до', details.budgetMax && money.format(Number(details.budgetMax))],
      ['Побажання до букета', details.wishes],
      ['Листівка', details.card || (details.cardChoice === 'yes' ? 'Потрібна' : '')],
      ['Коментар', details.comment],
      ['Внутрішня примітка', details.internalNote],
      ['Букет, грн', details.orderTotal],
      ['Доставка, грн', details.deliveryFee],
      ['Загальна вартість', amount !== null && money.format(amount)],
      ['Оплата', payments[order.payment]],
      ['Передоплата', order.advance != null && money.format(order.advance)],
      ['До оплати', remaining !== null && money.format(remaining)],
      ['Канал', channels[order.channel]],
      ['Тип клієнта', customerTypes[order.customer_type]],
    ].map(([label, value], index) => value ? <div key={index}><dt>{label}</dt><dd>{value}</dd></div> : null)}
  </dl>;
}

function StatsBars({ title, values }: { title: string; values: [string, number][] }) {
  const max = values.reduce((sum, [, value]) => sum + value, 0) || 1;
  return <figure className="ko-stats-chart">
    <figcaption>{title}</figcaption>
    {values.map(([label, value]) => <div key={label}>
      <span>{label} <strong>{value}</strong></span>
      <meter min={0} max={max} value={value} aria-label={label} />
    </div>)}
  </figure>;
}

export function SalesStats({ rows, today }: { rows: Daily[]; today: string }) {
  const [period, setPeriod] = useState('month');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const date = new Date(today + 'T00:00:00Z');
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const starts: Record<string, string> = {
    day: today, week: monday.toISOString().slice(0, 10), year: today.slice(0, 4) + '-01-01', custom: from,
  };
  const filtered = rows.filter(row => period === 'month' ? row.day.startsWith(month + '-') :
    row.day >= starts[period] && row.day <= (period === 'custom' ? to : today));
  const completed = filtered.filter(row => row.stage === 'completed');
  const clients = filtered.filter(row => row.stage !== 'cancelled' && row.stage !== 'draft');
  const count = (data: Daily[]) => data.reduce((sum, row) => sum + Number(row.orders), 0);
  const sales = completed.reduce((sum, row) => sum + Number(row.sales), 0);
  const priced = completed.reduce((sum, row) => sum + Number(row.priced), 0);
  const first = count(clients.filter(row => row.customer_type === 'first'));
  const repeat = count(clients.filter(row => row.customer_type === 'repeat'));
  const unknown = count(clients) - first - repeat;
  const delivery = count(completed.filter(row => row.method === 'delivery'));
  const pickup = count(completed.filter(row => row.method === 'pickup'));
  const percent = (value: number) => count(clients) ? Math.round(value / count(clients) * 100) + '%' : '—';
  return <section className="ko-panel">
    <h2 id="ko-sales-heading">Статистика продажів</h2>
    <div className="ko-grid">
      <label>Період <select value={period} onChange={event => setPeriod(event.target.value)}>
        <option value="day">День</option><option value="week">Тиждень</option><option value="month">Місяць</option>
        <option value="year">Рік</option><option value="custom">Довільний період</option>
      </select></label>
      {period === 'month' && <label>Місяць<input type="month" value={month}
        onChange={event => setMonth(event.target.value)} /></label>}
      {period === 'custom' && <>
        <label>Від<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>До<input type="date" min={from} value={to} onChange={event => setTo(event.target.value)} /></label>
      </>}
    </div>
    <div className="ko-dashboard-grid">
      {[
        ['Усі замовлення', count(filtered)],
        ['Обсяг продажів', money.format(sales)],
        ['Середній чек', priced ? money.format(sales / priced) : '—'],
        ['Доставки', delivery], ['Самовивози', pickup],
        ['Постійні клієнти', repeat + ' · ' + percent(repeat)],
        ['Нові клієнти', first + ' · ' + percent(first)],
      ].map(([label, value]) => <div key={label}>{label}<strong>{value}</strong></div>)}
    </div>
    <p>Кількість і частка клієнтів рахуються за замовленнями. {unknown > 0 && "Без позначки типу: " + unknown + "."}</p>
    <div className="ko-grid">
      <StatsBars title="Замовлення за типом клієнта" values={[[ 'Постійні', repeat ], [ 'Нові', first ], [ 'Без позначки', unknown ]]} />
      <StatsBars title="Спосіб отримання" values={[[ 'Доставка', delivery ], [ 'Самовивіз', pickup ]]} />
    </div>
  </section>;
}
