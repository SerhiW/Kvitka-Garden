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

const optionsByField = {
  method: [['pickup', 'Самовивіз'], ['delivery', 'Доставка']],
  recipientType: [['self', 'Отримувати буду я'], ['other', 'Інша людина']],
  cardChoice: [['no', 'Ні'], ['yes', 'Так']],
  consent: [['yes', 'Погоджено']],
};

const pickupMaps = 'https://www.google.com/maps/search/?api=1&query=Kvitka+Coffee+Flowers+Trakt+Hlynianskyi+1E+Lviv';
const times = Array.from({ length: 288 }, (_, index) =>
  String(Math.floor(index / 12)).padStart(2, '0') + ':' + String((index % 12) * 5).padStart(2, '0'),
);

function OrderFields({ value, change, required }: {
  value: Details; change: (value: Details) => void; required?: boolean;
}) {
  const recipient = value.recipientType || (value.recipient || value.recipientPhone ? 'other' : '');
  const cardChoice = value.cardChoice || (value.card ? 'yes' : 'no');
  const timeOptions = value.time && !times.includes(value.time) ? [...times, value.time].sort() : times;
  const order = ['name', 'phone', 'method', 'recipientType', 'recipient', 'recipientPhone',
    'address', 'addressExtra', 'mapPin', 'date', 'time', 'bouquet', 'cardChoice', 'card', 'comment', 'consent'];
  const sortedFields = [...fields].sort(([first], [second]) => order.indexOf(first) - order.indexOf(second));

  return <div className="ko-grid">
    {sortedFields.filter(([key]) => {
      if (key === 'address' || key === 'addressExtra' || key === 'mapPin' || key === 'recipientType') return value.method === 'delivery';
      if (key === 'recipient' || key === 'recipientPhone') return value.method === 'delivery' && recipient === 'other';
      if (key === 'card') return cardChoice === 'yes';
      return true;
    }).map(([key, label, type, max]) => {
      const mandatory = required && ['name', 'phone', 'method', 'date', 'address',
        'recipientType', 'recipient', 'recipientPhone', 'card'].includes(key);
      const selected = key === 'recipientType' ? recipient : key === 'cardChoice' ? cardChoice : value[key] || '';
      const set = (text: string) => change({ ...value, [key]: text });
      return <div key={key}>
        <label>{label}
          {type === 'select' || type === 'time' ? <select value={selected} required={mandatory} onChange={event => set(event.target.value)}>
            <option value="">{key === 'time' ? 'Оберіть бажаний час' : 'Оберіть варіант'}</option>
            {(type === 'time' ? timeOptions.map(time => [time, time]) : optionsByField[key as keyof typeof optionsByField])
              .map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select> : key === 'card' || key === 'comment' ?
            <textarea rows={2} maxLength={max} required={mandatory} value={selected} onChange={event => set(event.target.value)} /> :
            <input type={type} maxLength={max} required={mandatory}
              placeholder={key === 'name' ? '@username або ім’я' : key === 'mapPin' ? 'https://maps.app.goo.gl/…' : undefined}
              value={selected} onChange={event => set(event.target.value)} />}
        </label>
        {key === 'method' && value.method === 'pickup' &&
          <p>Львів, вул. Тракт Глинянський, 1Е. <a href={pickupMaps} target="_blank" rel="noreferrer">Відкрити карту</a></p>}
        {key === 'mapPin' &&
          <p><a href="https://www.google.com/maps/" target="_blank" rel="noreferrer">Поставити мітку в Google Maps</a> і вставити посилання сюди.</p>}
      </div>;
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

const paymentPurpose = 'за квіти для найдорожчих';
const instagramDirect = 'https://ig.me/m/kvitka.garden';
const customerDefaults: Details = { method: 'delivery', recipientType: 'self' };
const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export function CustomerOrder({ bankAccount }: { bankAccount?: string }) {
  const [details, setDetails] = useState<Details>(customerDefaults);
  const [token, setToken] = useState('');
  const [requestId, setRequestId] = useState('');
  const [channel, setChannel] = useState('website');
  const [busy, setBusy] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [pin, setPin] = useState(false);

  useEffect(() => {
    const share = window.location.hash.slice(1);
    const params = new URLSearchParams(window.location.search);
    const nickname = params.get('ig')?.trim().replace(/^@/, '');
    const instagram = nickname && /^[a-zA-Z0-9._]{1,30}$/.test(nickname) ? '@' + nickname : '';
    setChannel(params.get('source') === 'instagram' || instagram ? 'instagram' : 'website');
    setRequestId(crypto.randomUUID());
    setToken(share);
    if (!share) {
      if (instagram) setDetails({ ...customerDefaults, name: instagram });
      setBusy(false);
      return;
    }
    api({ action: 'prefill', token: share }).then(({ details: draft }) => {
      setDetails({
        ...customerDefaults, ...draft, name: draft.name || instagram, consent: '',
        recipientType: draft.recipientType || (draft.recipient || draft.recipientPhone ? 'other' : 'self'),
        cardChoice: draft.cardChoice || (draft.card ? 'yes' : 'no'),
      });
      setPin(Boolean(draft.mapPin));
    }).catch(reason => {
      setBlocked(true);
      setError(message(reason));
    }).finally(() => setBusy(false));
  }, []);

  function change(key: keyof Details, value: string) {
    setDetails(previous => ({ ...previous, [key]: value }));
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(label + ' скопійовано.');
    } catch {
      setCopyStatus('Виділіть і скопіюйте текст вручну.');
    }
  }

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

  const [hour, minute] = (details.time || ':').split(':');
  const availableMinutes = !minute || minutes.includes(minute) ? minutes : [...minutes, minute].sort();
  const delivery = details.method === 'delivery';

  return <main className="ko ko-client">
    <header className="ko-order-brand">
      <a href="https://www.kvitka.lviv.ua/">Kvitka.garden</a>
    </header>
    <h1>Оформлення замовлення</h1>
    <p>Ти на правильному шляху. Він веде до квітів. 🌷</p>
    {saved ? <div className="ko-panel" role="status">
      <h2>Ти молодець! Робиш гарні речі. 🌷</h2>
      <p>Замовлення отримали. Скоро зв’яжемося для підтвердження деталей.</p>
    </div> :
      <form onSubmit={submit} className="ko-panel ko-order-form">
        <fieldset disabled={busy || blocked}>
          <section>
            <h2>Як із тобою зв’язатися?</h2>
            <div className="ko-grid">
              <label>Ім’я або Instagram (необов’язково)<input value={details.name || ''} maxLength={100} autoComplete="name"
                placeholder="@username або ім’я" onChange={e => change('name', e.target.value)} /></label>
              <label>Номер телефону<input type="tel" value={details.phone || ''} maxLength={30}
                autoComplete="tel" required pattern=".*[0-9].*" onChange={e => change('phone', e.target.value)} /></label>
            </div>
          </section>
          <fieldset>
            <legend>Спосіб отримання</legend>
            <div className="ko-order-options">
              <label><input type="radio" name="method" checked={delivery}
                onChange={() => change('method', 'delivery')} /> Доставка</label>
              <label><input type="radio" name="method" checked={!delivery}
                onChange={() => change('method', 'pickup')} /> Самовивіз</label>
            </div>
          </fieldset>
          {delivery ? <>
            <fieldset>
              <legend>Отримувач</legend>
              <div className="ko-order-options">
                <label><input type="radio" name="recipientType" checked={details.recipientType === 'self'}
                  onChange={() => change('recipientType', 'self')} /> Отримувати буду я</label>
                <label><input type="radio" name="recipientType" checked={details.recipientType === 'other'}
                  onChange={() => change('recipientType', 'other')} /> Отримувач — інша особа</label>
              </div>
              {details.recipientType === 'other' && <div className="ko-grid">
                <label>Ім’я отримувача<input value={details.recipient || ''} maxLength={100}
                  onChange={e => change('recipient', e.target.value)} /></label>
                <label>Телефон отримувача<input type="tel" value={details.recipientPhone || ''} maxLength={30}
                  onChange={e => change('recipientPhone', e.target.value)} /></label>
              </div>}
            </fieldset>
            <section>
              <h2>Адреса доставки</h2>
              <label>Населений пункт, вулиця, будинок (якщо відомі)<input value={details.address || ''} maxLength={300}
                onChange={e => change('address', e.target.value)} /></label>
              <label>Квартира, під’їзд, поверх<input value={details.addressExtra || ''} maxLength={150}
                onChange={e => change('addressExtra', e.target.value)} /></label>
              <label className="ko-check"><input type="checkbox" checked={pin} onChange={e => {
                setPin(e.target.checked);
                if (!e.target.checked) change('mapPin', '');
              }} /> Позначити місце доставки на карті</label>
              {pin && <label>Посилання на мітку Google Maps
                <input type="url" pattern="https://.+" value={details.mapPin || ''} maxLength={600}
                  onChange={e => change('mapPin', e.target.value)} />
                <a href="https://www.google.com/maps/" target="_blank" rel="noreferrer">Відкрити Google Maps і скопіювати посилання на мітку</a>
              </label>}
            </section>
          </> : <section>
            <h2>Адреса самовивозу</h2>
            <p>Львів, вул. Тракт Глинянський, 1Е. <a href={pickupMaps} target="_blank" rel="noreferrer">Відкрити карту</a></p>
          </section>}
          <details open={Boolean(details.date || details.time) || undefined}>
            <summary>Дата й час (необов’язково)</summary>
            <div className="ko-order-date">
              <label>Дата<input type="date" value={details.date || ''} onChange={e => change('date', e.target.value)} /></label>
              <label>Години<select value={hour} onChange={e => change('time', e.target.value ? e.target.value + ':' + (minute || '00') : '')}>
                <option value="">—</option>
                {hours.map(value => <option key={value}>{value}</option>)}
              </select></label>
              <label>Хвилини<select value={minute} onChange={e => change('time', e.target.value ? (hour || '12') + ':' + e.target.value : '')}>
                <option value="">—</option>
                {availableMinutes.map(value => <option key={value}>{value}</option>)}
              </select></label>
            </div>
          </details>
          <details>
            <summary>Реквізити для оплати</summary>
            {bankAccount ? <div className="ko-actions">
              <p>IBAN <strong>{bankAccount}</strong></p>
              <button type="button" onClick={() => void copy(bankAccount, 'IBAN')}>Скопіювати IBAN</button>
            </div> : <p>Реквізити надішлемо після підтвердження замовлення.</p>}
            <div className="ko-actions">
              <p>Призначення платежу — {paymentPurpose}</p>
              <button type="button" onClick={() => void copy(paymentPurpose, 'Призначення')}>Скопіювати призначення</button>
            </div>
            {copyStatus && <p role="status">{copyStatus}</p>}
            <p>Після оплати надішліть скриншот підтвердження в Instagram.</p>
            <a href={instagramDirect} target="_blank" rel="noreferrer">Перейти в Instagram Direct</a>
          </details>
          <details open={details.cardChoice === 'yes' || undefined}>
            <summary>Листівка й коментар (необов’язково)</summary>
            <label className="ko-check"><input type="checkbox" checked={details.cardChoice === 'yes'}
              onChange={e => change('cardChoice', e.target.checked ? 'yes' : 'no')} /> Так, додати листівку</label>
            {details.cardChoice === 'yes' && <label>Текст листівки<textarea rows={3} maxLength={300}
              value={details.card || ''} onChange={e => change('card', e.target.value)} /></label>}
            <label>Додатковий коментар<textarea placeholder="За потреби…" rows={3} maxLength={500}
              value={details.comment || ''} onChange={e => change('comment', e.target.value)} /></label>
          </details>
          <label className="ko-check"><input type="checkbox" required checked={details.consent === 'yes'}
            onChange={e => change('consent', e.target.checked ? 'yes' : '')} /> Погоджуюся на обробку даних для виконання замовлення</label>
          <button className="ko-send-order" type="submit">{busy ? 'Зачекайте…' : 'Відправити замовлення'}</button>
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
