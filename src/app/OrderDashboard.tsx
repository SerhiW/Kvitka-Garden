import { useState } from 'react';
import { addressConfirmation, channels, customerTypes, payments, type Order } from './flower-order-fields';

export const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' });
export function total(details:Order['details']){
  const bouquet=details.orderTotal?.trim();
  const fee=details.method==='delivery'?details.deliveryFee?.trim():'0';
  if(!bouquet||!fee||![bouquet,fee].every(v=>/^\d{1,8}([.,]\d{1,2})?$/.test(v)))return null;
  const cents=(v:string)=>Math.round(Number(v.replace(',','.'))*100);
  return (cents(bouquet)+cents(fee))/100;
}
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
      ['Код у Telegram', order.id.slice(0, 8)],
      ['Створено', order.created_at && new Date((order as Order & {submitted_at?:string}).submitted_at||order.created_at).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })],
      ['Отримання букета', [details.date && displayDate(details.date), details.time].filter(Boolean).join(' · ')],
      ['Замовник', details.name],
      ['Телефон замовника', details.phone && <a href={'tel:' + details.phone}>{details.phone}</a>],
      ['Спосіб отримання', details.method === 'delivery' ? 'Доставка' : details.method === 'pickup' ? 'Самовивіз' : ''],
      ['Отримувач', details.recipientType === 'self' ? 'Замовник' : details.recipient],
      ['Телефон отримувача', details.recipientPhone && <a href={'tel:' + details.recipientPhone}>{details.recipientPhone}</a>],
      ['Адреса', details.addressToConfirm === 'yes' ? addressConfirmation :
        [details.address, details.addressExtra].filter(Boolean).join(', ')],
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
      ['Загальна вартість', amount === null ? 'Потребує уточнення' : money.format(amount)],
      ['Оплата', payments[order.payment]],
      ['Передоплата', order.advance != null && money.format(order.advance)],
      ['До оплати', remaining !== null && money.format(remaining)],
      ['Канал', channels[order.channel]],
      ['Тип клієнта', customerTypes[order.customer_type]],
    ].map(([label, value], index) => value ? <div key={index}><dt>{label}</dt><dd>{value}</dd></div> : null)}
  </dl>;
}

function StatsBars({ title, values, currency = false, share = false }: {
  title: string; values: [string, number][]; currency?: boolean; share?: boolean;
}) {
  const sum = values.reduce((total, [, value]) => total + value, 0);
  const max = share ? sum : Math.max(0, ...values.map(([, value]) => value));
  return <figure className="ko-stats-chart">
    <figcaption>{title}</figcaption>
    {max === 0 && <p>За вибраний період даних немає.</p>}
    {max > 0 && values.map(([label, value], index) => <div key={label}>
      <span>{label} <strong>{currency ? money.format(value) : value}
        {share && ' · ' + Math.round(value / max * 100) + '%'}</strong></span>
      <div className="ko-chart-track" aria-hidden="true">
        <div className={'ko-chart-fill ko-chart-color-' + (share ? index % 3 : currency ? 1 : 0)} style={{ width: (value / max * 100) + '%' }} />
      </div>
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
  const spansMonths = period === 'year' || (period === 'custom' && from.slice(0, 7) !== to.slice(0, 7));
  const trend = new Map<string, { orders: number; sales: number }>();
  for (const row of clients) {
    const key = spansMonths ? row.day.slice(0, 7) : row.day;
    const point = trend.get(key) ?? { orders: 0, sales: 0 };
    point.orders += Number(row.orders);
    if (row.stage === 'completed') point.sales += Number(row.sales);
    trend.set(key, point);
  }
  const points = Array.from(trend).sort(([a], [b]) => a.localeCompare(b));
  const trendLabel = (key: string) => spansMonths
    ? new Intl.DateTimeFormat('uk-UA', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(key + '-01T00:00:00Z'))
    : displayDate(key).slice(0, 5);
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
      <StatsBars title="Замовлення за типом клієнта" share values={[[ 'Постійні', repeat ], [ 'Нові', first ], [ 'Без позначки', unknown ]]} />
      <StatsBars title="Спосіб отримання" share values={[[ 'Доставка', delivery ], [ 'Самовивіз', pickup ]]} />
      <StatsBars title={spansMonths ? 'Замовлення за місяцями' : 'Замовлення за датами'} values={points.map(([key, point]) => [trendLabel(key), point.orders])} />
      <StatsBars title={spansMonths ? 'Продажі за місяцями' : 'Продажі за датами'} currency values={points.filter(([, point]) => point.sales > 0).map(([key, point]) => [trendLabel(key), point.sales])} />
    </div>
  </section>;
}
