import { useState } from 'react';
import { channels, customerTypes, payments, stages, type Order } from './flower-order-fields';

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
      ['Статус', stages[order.stage]],
      ['Перевірка', order.seen ? 'Опрацьовано' : 'Неопрацьовано'],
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

export function SalesStats({ rows, today }: { rows: Daily[]; today: string }) {
  const [period, setPeriod] = useState('month');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [comparison, setComparison] = useState('month');
  const date = new Date(today + 'T00:00:00Z');
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const starts: Record<string, string> = {
    day: today, week: monday.toISOString().slice(0, 10), month: today.slice(0, 7) + '-01',
    year: today.slice(0, 4) + '-01-01', custom: from,
  };
  const filtered = rows.filter(row => row.day >= starts[period] && row.day <= (period === 'custom' ? to : today));
  const completed = filtered.filter(row => row.stage === 'completed');
  const count = (data: Daily[]) => data.reduce((sum, row) => sum + Number(row.orders), 0);
  const sales = (data: Daily[]) => data.reduce((sum, row) => sum + Number(row.sales), 0);
  const priced = completed.reduce((sum, row) => sum + Number(row.priced), 0);
  function group(data: Daily[], key: (row: Daily) => string) {
    const groups = new Map<string, number>();
    for (const row of data) {
      const label = key(row);
      groups.set(label, (groups.get(label) ?? 0) + Number(row.orders));
    }
    return [...groups].sort((a, b) => b[1] - a[1]);
  }
  const comparisons = [...new Set(rows.map(row => row.day.slice(0, comparison === 'month' ? 7 : 4)))].sort().reverse();
  return <section className="ko-panel">
    <h2>Статистика продажів</h2>
    <label>Період <select value={period} onChange={event => setPeriod(event.target.value)}>
      <option value="day">День</option><option value="week">Тиждень</option><option value="month">Місяць</option>
      <option value="year">Рік</option><option value="custom">Довільний період</option>
    </select></label>
    {period === 'custom' && <div className="ko-grid">
      <label>Від<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
      <label>До<input type="date" min={from} value={to} onChange={event => setTo(event.target.value)} /></label>
    </div>}
    <div className="ko-dashboard-grid">
      {[
        ['Усі замовлення', count(filtered)], ['Виконані', count(completed)],
        ['Скасовані', count(filtered.filter(row => row.stage === 'cancelled'))],
        ['Обсяг продажів', money.format(sales(completed))],
        ['Середній чек', priced ? money.format(sales(completed) / priced) : '—'],
        ['Доставки', count(completed.filter(row => row.method === 'delivery'))],
        ['Самовивози', count(completed.filter(row => row.method === 'pickup'))],
      ].map(([label, value]) => <div key={label}>{label}<strong>{value}</strong></div>)}
    </div>
    <div className="ko-grid">
      {([
        ['Канали залучення', group(completed, row => channels[row.channel] ?? row.channel)],
        ['Нові та постійні клієнти', group(completed, row => customerTypes[row.customer_type] ?? row.customer_type)],
        ['Дні тижня', group(completed, row => new Date(row.day + 'T00:00:00Z').toLocaleDateString('uk-UA', { weekday: 'long', timeZone: 'UTC' }))],
        ['Години отримання', group(completed.filter(row => row.hour), row => row.hour + ':00')],
      ] as const).map(([label, entries]) => <div key={label}><h3>{label}</h3>
        {entries.map(([name, orders]) => <p key={name}>{name} — {orders} ({Math.round(orders / count(completed) * 100)}%)</p>)}
      </div>)}
    </div>
    <label>Порівняння <select value={comparison} onChange={event => setComparison(event.target.value)}>
      <option value="month">За місяцями</option><option value="year">За роками</option>
    </select></label>
    <table><thead><tr><th>Період</th><th>Виконано</th><th>Продажі</th></tr></thead><tbody>
      {comparisons.map(key => {
        const items = rows.filter(row => row.day.startsWith(key) && row.stage === 'completed');
        return <tr key={key}><td>{key}</td><td>{count(items)}</td><td>{money.format(sales(items))}</td></tr>;
      })}
    </tbody></table>
  </section>;
}
