import { useState } from 'react';
import type { Order } from './flower-order-fields';

const dayLabels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const kyivMonth = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit',
});
const heading = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function Calendar({ selected, select, orders, today }: {
  selected: string; select: (date: string) => void; orders: Order[]; today: string;
}) {
  const [month, setMonth] = useState(() => kyivMonth.format(new Date()));
  const [year, number] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const counts = new Map<string, number>();
  const unprocessed = new Set<string>();
  for (const order of orders) {
    const date = order.details.date;
    if (date && order.stage !== 'draft' && order.stage !== 'cancelled') {
      counts.set(date, (counts.get(date) ?? 0) + 1);
      if (!order.seen) unprocessed.add(date);
    }
  }

  function move(delta: number) {
    setMonth(new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7));
  }

  return <>
    <div className="ko-actions">
      <button type="button" aria-label="Попередній місяць" onClick={() => move(-1)}>‹</button>
      <strong>{heading.format(first)}</strong>
      <button type="button" aria-label="Наступний місяць" onClick={() => move(1)}>›</button>
      <button type="button" aria-label="Попередній рік" onClick={() => move(-12)}>− рік</button>
      <button type="button" aria-label="Наступний рік" onClick={() => move(12)}>+ рік</button>
      <button type="button" onClick={() => { setMonth(today.slice(0, 7)); select(today); }}>Сьогодні</button>
      {selected && <button type="button" onClick={() => select('')}>Усі дати</button>}
    </div>
    <div className="ko-calendar" aria-label="Дні місяця">
      {dayLabels.map(day => <span key={day}>{day}</span>)}
      {Array.from({ length: offset }, (_, index) => <span key={'empty-' + index} />)}
      {Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const date = month + '-' + String(day).padStart(2, '0');
        const count = counts.get(date) ?? 0;
        return <button type="button" key={date} aria-pressed={selected === date}
          aria-label={date + ', замовлень: ' + count} onClick={() => select(selected === date ? '' : date)}>
          {day}{count > 0 && <small><i className={unprocessed.has(date) ? 'ko-dot ko-dot-new' : 'ko-dot'} /> {count}</small>}
        </button>;
      })}
    </div>
    <p><i className="ko-dot ko-dot-new" /> Є неопрацьовані · <i className="ko-dot" /> Усі опрацьовані</p>
  </>;
}
