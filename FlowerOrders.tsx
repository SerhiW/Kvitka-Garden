'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { channels, customerTypes, fields, payments, stages, type Details, type Order } from './flower-order-fields';
import Calendar from './OrderCalendar';
import './flower-orders.css';

const endpoint = '/api/flower-orders';
type Stats = Pick<Order, 'channel' | 'customer_type'> & { orders: number };

async function api(body?: object) {
  const response = await fetch(endpoint, {
    cache: 'no-store',
    ...(body ? { method: 'POST', body: JSON.stringify(body), headers: {
      'Content-Type': 'application/json', 'X-Kvitka-Request': '1',
    } } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Спробуйте ще раз.');
  return data;
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Спробуйте ще раз.';
}

function OrderFields({ value, change, required }: {
  value: Details; change: (value: Details) => void; required?: boolean;
}) {
  return <div className="ko-grid">
    {fields.filter(([key]) => key !== 'address' || value.method === 'delivery').map(([key, label, type, max]) => {
      const mandatory = required && ['name', 'phone', 'method', 'date', 'address'].includes(key);
      const set = (text: string) => change({ ...value, [key]: text });
      return <label key={key}>{label}
        {type === 'select' ? <select value={value[key] || ''} required={mandatory} onChange={event => set(event.target.value)}>
          <option value="">Оберіть спосіб</option>
          <option value="pickup">Самовивіз</option>
          <option value="delivery">Доставка</option>
        </select> : key === 'card' || key === 'comment' ?
          <textarea rows={2} maxLength={max} value={value[key] || ''} onChange={event => set(event.target.value)} /> :
          <input type={type} maxLength={max} required={mandatory} value={value[key] || ''} onChange={event => set(event.target.value)} />}
      </label>;
    })}
  </div>;
}

function Select<T extends string>({ label, value, options, change }: {
  label: string; value: T; options: Partial<Record<T, string>>; change: (value: T) => void;
}) {
  return <label>{label}<select value={value} onChange={event => change(event.target.value as T)}>
    {Object.entries(options).map(([key, name]) => <option value={key} key={key}>{String(name)}</option>)}
  </select></label>;
}

export function CustomerOrder() {
  const [details, setDetails] = useState<Details>({});
  const [token, setToken] = useState('');
  const [requestId, setRequestId] = useState('');
  const [channel, setChannel] = useState('website');
  const [busy, setBusy] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const share = window.location.hash.slice(1);
    const source = new URLSearchParams(window.location.search).get('source');
    setChannel(source === 'instagram' ? 'instagram' : 'website');
    setRequestId(crypto.randomUUID());
    setToken(share);
    if (!share) { setBusy(false); return; }
    api({ action: 'prefill', token: share }).then(data => setDetails(data.details)).catch(reason => {
      setBlocked(true);
      setError(message(reason));
    }).finally(() => setBusy(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api({ action: 'submit', details, token, id: requestId, channel });
      setSaved(true);
    } catch (reason) {
      setError(message(reason));
    } finally { setBusy(false); }
  }

  return <main className="ko">
    <a href="/">Kvitka Garden</a>
    <h1>Замовлення квітів</h1>
    {saved ? <p role="status">Замовлення отримали. Зв’яжемося з вами для підтвердження.</p> :
      <form onSubmit={submit} className="ko-panel">
        <fieldset disabled={busy || blocked}>
          <OrderFields value={details} change={setDetails} required />
          <button type="submit">{busy ? 'Зачекайте…' : 'Надіслати замовлення'}</button>
        </fieldset>
      </form>}
    {error && <p className="ko-error" role="alert">{error}</p>}
  </main>;
}

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Stats[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [details, setDetails] = useState<Details>({});
  const [channel, setChannel] = useState<Order['channel']>('unknown');
  const [customer, setCustomer] = useState<Order['customer_type']>('unknown');
  const [filter, setFilter] = useState('');
  const [advance, setAdvance] = useState('');

  async function refresh() {
    const data = await api();
    setOrders(data.orders);
    setStats(data.stats);
    setAuthenticated(true);
  }

  useEffect(() => {
    fetch(endpoint, { cache: 'no-store' }).then(async response => {
      if (response.status === 401) return;
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setOrders(data.orders);
      setStats(data.stats);
      setAuthenticated(true);
    }).catch(reason => setError(message(reason))).finally(() => setBusy(false));
  }, []);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await operation(); } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }

  function open(order: Order) {
    setCreating(false);
    setSelected(order);
    setAdvance(order.advance === null ? '' : String(order.advance));
  }

  function share(token: string) {
    return window.location.origin + '/order#' + token;
  }

  return <main className="ko">
    <h1>Замовлення Kvitka</h1>
    {error && <p className="ko-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!authenticated ? <form className="ko-panel" onSubmit={event => {
      event.preventDefault();
      void run(async () => { await api({ action: 'login', password }); setPassword(''); await refresh(); });
    }}>
      <label>Ключ доступу<input type="password" autoComplete="current-password" value={password}
        required onChange={event => setPassword(event.target.value)} /></label>
      <button disabled={busy}>Увійти</button>
    </form> : <>
      <div className="ko-actions">
        <button type="button" disabled={busy} onClick={() => {
          setSelected(null); setCreating(true); setDetails({}); setChannel('unknown'); setCustomer('unknown');
        }}>Нове замовлення</button>
        <button type="button" disabled={busy} onClick={() => void run(refresh)}>Оновити</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          await api({ action: 'logout' }); setAuthenticated(false); setOrders([]); setStats([]); setSelected(null); setCreating(false);
        })}>Вийти</button>
      </div>
      {creating && <section className="ko-panel">
        <h2>Нове замовлення</h2>
        <OrderFields value={details} change={setDetails} />
        <Select label="Канал продажу" value={channel} options={channels} change={setChannel} />
        <Select label="Клієнт" value={customer} options={customerTypes} change={setCustomer} />
        <div className="ko-actions">
          <button disabled={busy} onClick={() => void run(async () => {
            const data = await api({ action: 'create', details, channel, customer_type: customer });
            open(data.order); await refresh();
          })}>Зберегти замовлення</button>
          <button disabled={busy} onClick={() => void run(async () => {
            const data = await api({ action: 'create', draft: true, details, channel, customer_type: customer });
            open(data.order); await refresh();
          })}>Створити посилання для клієнта</button>
          <button onClick={() => setCreating(false)}>Закрити</button>
        </div>
      </section>}
      {selected && <form className="ko-panel" onSubmit={event => {
        event.preventDefault();
        void run(async () => {
          const data = await api({ ...selected, action: 'update', advance });
          open(data.order); setNotice('Зміни збережено.'); await refresh();
        });
      }}>
        <h2>{stages[selected.stage]}</h2>
        <OrderFields value={selected.details} change={value => setSelected({ ...selected, details: value })} />
        <div className="ko-grid">
          <Select label="Статус замовлення" value={selected.stage}
            options={selected.share_token ? stages : {
              new: stages.new, confirmed: stages.confirmed, completed: stages.completed, cancelled: stages.cancelled,
            }} change={stage => setSelected({ ...selected, stage })} />
          <Select label="Канал продажу" value={selected.channel} options={channels}
            change={value => setSelected({ ...selected, channel: value })} />
          <Select label="Клієнт" value={selected.customer_type} options={customerTypes}
            change={value => setSelected({ ...selected, customer_type: value })} />
          <Select label="Оплата" value={selected.payment} options={payments}
            change={payment => setSelected({ ...selected, payment })} />
          {selected.payment === 'partial' && <label>Сума передоплати, грн<input type="number" required
            step="0.01" min="0.01" max="9999999999.99" value={advance} onChange={event => setAdvance(event.target.value)} /></label>}
        </div>
        <label className="ko-check"><input type="checkbox" checked={selected.seen}
          onChange={event => setSelected({ ...selected, seen: event.target.checked })} /> Повідомлення переглянуто</label>
        {selected.share_token && <label>Посилання для клієнта
          <input readOnly value={share(selected.share_token)} onFocus={event => event.currentTarget.select()} />
          <button type="button" onClick={() => void run(async () => {
            await navigator.clipboard.writeText(share(selected.share_token!)); setNotice('Посилання скопійовано.');
          })}>Скопіювати</button>
        </label>}
        <div className="ko-actions">
          {(['archive', 'cancel'] as const).map(action => <button key={action} type="button" disabled={busy} onClick={() => {
            const label = action === 'archive' ? 'Стерти дані замовлення, зберігши його внесок у статистику?' : 'Видалити дані скасованого замовлення?';
            if (window.confirm(label)) void run(async () => {
              await api({ id: selected.id, revision: selected.revision, action });
              setSelected(null); await refresh();
            });
          }}>{action === 'archive' ? 'Очистити історію' : 'Скасувати й видалити'}</button>)}
          <button type="button" onClick={() => setSelected(null)}>Закрити</button>
        </div>
        <div className="ko-save"><button disabled={busy}>Зберегти дані</button></div>
      </form>}
      <section className="ko-panel">
        <h2>Календар замовлень</h2>
        <Calendar selected={filter} select={setFilter} orders={orders} />
        <ul className="ko-list">
          {orders.filter(order => !filter || order.details.date === filter).map(order => <li key={order.id}>
            <button onClick={() => open(order)}>
              {!order.seen && '● '}{order.details.date || 'Без дати'} {order.details.time} · {order.details.name || 'Без імені'} · {stages[order.stage]}
            </button>
          </li>)}
        </ul>
        {!orders.some(order => !filter || order.details.date === filter) && <p>Замовлень немає.</p>}
      </section>
      <section className="ko-panel">
        <h2>Статистика замовлень</h2>
        <table><thead><tr><th>Канал</th><th>Клієнт</th><th>Замовлень</th></tr></thead>
          <tbody>{stats.map(row => <tr key={row.channel + row.customer_type}>
            <td>{channels[row.channel]}</td><td>{customerTypes[row.customer_type]}</td><td>{row.orders}</td>
          </tr>)}</tbody>
        </table>
      </section>
    </>}
  </main>;
}
