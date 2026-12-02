'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { channels, customerTypes, fields, payments, stages, type Details, type Order } from './flower-order-fields';
import Calendar from './OrderCalendar';
import OrderMap from './OrderMap';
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
    'address', 'addressExtra', 'mapPin', 'date', 'time', 'bouquet', 'budgetMin', 'budgetMax', 'wishes', 'orderTotal', 'bouquetPhoto', 'cardChoice', 'card', 'comment', 'consent'];
  const sortedFields = [...fields].sort(([first], [second]) => order.indexOf(first) - order.indexOf(second));

  return <div className="ko-grid">
    {sortedFields.filter(([key]) => {
      if (key === 'bouquetPhoto') return false;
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
            <input type={type} inputMode={key === 'orderTotal' ? 'decimal' : undefined} maxLength={max} required={mandatory}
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

function BouquetPhoto({ value, change }: { value: string; change: (value: string) => void }) {
  const [status, setStatus] = useState('');
  const version = useRef(0);
  async function attach(file?: File) {
    const current = ++version.current;
    if (!file) return;
    setStatus('Готуємо фото…');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) { bitmap.close(); throw new Error(); }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      let photo = canvas.toDataURL('image/jpeg', .75);
      if (photo.length > 90000) photo = canvas.toDataURL('image/jpeg', .42);
      if (photo.length > 90000) throw new Error();
      if (current === version.current) { change(photo); setStatus('Фото готове. Збережіть замовлення.'); }
    } catch {
      if (current === version.current) setStatus('Не вдалося додати фото. Спробуйте інший файл.');
    }
  }
  return <div>
    <label>Фото букета<input type="file" accept="image/*" onChange={e => {
      void attach(e.target.files?.[0]); e.target.value = '';
    }} /></label>
    {value && <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={value} alt="Фото букета" width={160} />
      <button type="button" onClick={() => { ++version.current; change(''); setStatus(''); }}>Прибрати фото</button>
    </>}
    {status && <p role="status">{status}</p>}
  </div>;
}

function kyivDate(offset: number) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const part = (key: string) => Number(parts.find(entry => entry.type === key)?.value);
  return new Date(Date.UTC(part('year'), part('month') - 1, part('day') + offset)).toISOString().slice(0, 10);
}

const paymentPurpose
 = 'За квіти для найдорожчих';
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
  const [hasDraftPreferences, setHasDraftPreferences] = useState(false);
  const [customDate, setCustomDate] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const share = window.location.hash.slice(1);
    const params = new URLSearchParams(window.location.search);
    const nickname = params.get('ig')?.trim().replace(/^@/, '');
    const instagram = nickname && /^[a-zA-Z0-9._]{1,30}$/.test(nickname) ? '@' + nickname : '';
    setChannel(params.get('source') === 'instagram' || instagram ? 'instagram' : 'website');
    setRequestId(crypto.randomUUID());
    setToken(share);
    if (!share) {
      const bouquet = params.get('bouquet')?.trim().slice(0, 300);
      setDetails({ ...customerDefaults, name: instagram, bouquet });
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
      setHasDraftPreferences(Boolean(draft.budgetMin || draft.budgetMax || draft.wishes));
      setCustomDate(Boolean(draft.date && ![kyivDate(0), kyivDate(1)].includes(draft.date)));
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
    if (details.budgetMin && details.budgetMax && Number(details.budgetMin) > Number(details.budgetMax)) {
      setError('Бюджет «від» має бути меншим або дорівнювати бюджету «до».');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const submitted = { ...details };
      delete submitted.orderTotal;
      delete submitted.bouquetPhoto;
      await api({ action: 'submit', details: submitted, token, id: requestId, channel });
      setSaved(true);
    } catch (reason) {
      setError(message(reason));
    } finally { setBusy(false); }
  }

  const [hour, minute] = (details.time || ':').split(':');
  const availableMinutes = !minute || minutes.includes(minute) ? minutes : [...minutes, minute].sort();
  const delivery = details.method === 'delivery';
  const today = kyivDate(0);
  const tomorrow = kyivDate(1);

  return <main className="ko ko-client">
    <header className="ko-order-brand">
      <a href="https://www.kvitka.lviv.ua/">Kvitka.garden</a>
    </header>
    <h1>Оформлення замовлення</h1>
    <p>Ти на правильному шляху.</p>
    {saved ? <div className="ko-panel" role="status">
      <h2>Ти молодець! Робиш гарні речі. 🌷</h2>
      <p>Замовлення отримали.</p>
    </div> :
      <form onSubmit={submit} className="ko-panel ko-order-form">
        <fieldset disabled={busy || blocked}>
          {details.bouquet && <section>
            <h2>Обраний букет</h2>
            <p>{details.bouquet}</p>
            {details.bouquetPhoto && <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={details.bouquetPhoto} alt="Обраний букет" width={180} />
            </>}
          </section>}
          {!details.bouquet && details.bouquetPhoto && <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={details.bouquetPhoto} alt="Букет до замовлення" width={180} />
          </>}
          {hasDraftPreferences && <section>
            <h2>Бюджет і побажання</h2>
            <div className="ko-grid">
              <label>Від, грн<input type="number" min="0" max="99999999" step="1" value={details.budgetMin || ''}
                onChange={e => change('budgetMin', e.target.value)} /></label>
              <label>До, грн<input type="number" min="0" max="99999999" step="1" value={details.budgetMax || ''}
                onChange={e => change('budgetMax', e.target.value)} /></label>
            </div>
            <label>Побажання<textarea rows={2} maxLength={500} value={details.wishes || ''}
              placeholder="Колір, нагода або улюблені квіти" onChange={e => change('wishes', e.target.value)} /></label>
          </section>}
          <section>
            <h2>Замовник</h2>
            <div className="ko-grid">
              <label>Ім’я або Instagram<input value={details.name || ''} maxLength={100} autoComplete="name"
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
              <label>Населений пункт, вулиця, будинок<input value={details.address || ''} maxLength={300}
                onChange={e => change('address', e.target.value)} /></label>
              <label>Квартира, під’їзд, поверх<input value={details.addressExtra || ''} maxLength={150}
                onChange={e => change('addressExtra', e.target.value)} /></label>
              <label className="ko-check"><input type="checkbox" checked={pin} onChange={e => {
                setPin(e.target.checked);
                if (!e.target.checked) change('mapPin', '');
              }} /> Позначити місце доставки на карті</label>
              {pin && <OrderMap value={details.mapPin || ''} change={url => change('mapPin', url)} />}
            </section>
          </> : <section>
            <h2>Адреса самовивозу</h2>
            <p>Львів, вул. Тракт Глинянський, 1Е.</p>
            <iframe className="ko-inline-map" title="Карта самовивозу Kvitka Garden" loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              src="https://maps.google.com/maps?q=Львів,%20вул.%20Тракт%20Глинянський,%201Е&z=16&output=embed" />
          </section>}
          <section>
            <h2>Дата й час</h2>
            <div className="ko-actions ko-date-options" role="group" aria-label="Швидкий вибір дати">
              <button type="button" aria-pressed={!customDate && details.date === today} onClick={() => {
                setCustomDate(false); change('date', kyivDate(0));
              }}>Сьогодні</button>
              <button type="button" aria-pressed={!customDate && details.date === tomorrow} onClick={() => {
                setCustomDate(false); change('date', kyivDate(1));
              }}>Завтра</button>
              <button type="button" aria-pressed={customDate} onClick={() => {
                if (!customDate) change('date', '');
                setCustomDate(true);
                requestAnimationFrame(() => {
                  const input = dateInput.current;
                  input?.focus();
                });
              }}>Інша дата</button>
            </div>
            <div className="ko-order-date">
              {customDate && <label>Дата<input ref={dateInput} type="date" min={today} required value={details.date || ''}
                onChange={e => change('date', e.target.value)} /></label>}
              <label>Години<select value={hour} onChange={e => change('time', e.target.value ? e.target.value + ':' + (minute || '00') : '')}>
                <option value="">—</option>
                {hours.map(value => <option key={value}>{value}</option>)}
              </select></label>
              <label>Хвилини<select value={minute} onChange={e => change('time', e.target.value ? (hour || '12') + ':' + e.target.value : '')}>
                <option value="">—</option>
                {availableMinutes.map(value => <option key={value}>{value}</option>)}
              </select></label>
            </div>
            {delivery && <p>Доставку на точний час узгоджуємо заздалегідь. Якщо це неможливо, доставимо якомога ближче до бажаного часу.</p>}
          </section>
          <section>
            <h2>Реквізити для оплати</h2>
            {bankAccount ? <div className="ko-actions">
              <p>IBAN <strong>{bankAccount}</strong></p>
              <button type="button" onClick={() => void copy(bankAccount, 'IBAN')}>Скопіювати IBAN</button>
            </div> : <p>Реквізити надішлемо після підтвердження замовлення.</p>}
            {copyStatus && <p role="status">{copyStatus}</p>}
            <div className="ko-payment-notes">
              <div>
                <h3>Передоплата</h3>
                <ul>
                  <li><strong>200 грн</strong>, якщо ви отримуєте букет самі.</li>
                  <li><strong>Повна передоплата</strong>, якщо букет отримує інша людина.</li>
                </ul>
              </div>
              <div>
                <h3>Вартість букета</h3>
                <p>{details.orderTotal ? <strong>{details.orderTotal} грн</strong> : 'Вартість букета повідомимо в чаті.'}</p>
              </div>
              <div>
                <h3>Призначення платежу</h3>
                <p>{paymentPurpose}</p>
              </div>
              <div>
                <h3>Підтвердження оплати</h3>
                <p>Після оплати надішліть скриншот підтвердження в чаті.</p>
              </div>
            </div>
          </section>
          <section>
            <h2>Листівка й коментар</h2>
            <label className="ko-check"><input type="checkbox" checked={details.cardChoice === 'yes'}
              onChange={e => change('cardChoice', e.target.checked ? 'yes' : 'no')} /> Так, додати листівку</label>
            {details.cardChoice === 'yes' && <label>Текст листівки<textarea rows={3} maxLength={300}
              value={details.card || ''} onChange={e => change('card', e.target.value)} /></label>}
            <label>Додатковий коментар<textarea placeholder="За потреби…" rows={3} maxLength={500}
              value={details.comment || ''} onChange={e => change('comment', e.target.value)} /></label>
          </section>
          <p>Використовуємо надані дані для оформлення та виконання замовлення.</p>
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
  const [creating, setCreating] = useState<'new' | 'personal' | null>(null);
  const [details, setDetails] = useState<Details>({});
  const [channel, setChannel] = useState<Order['channel']>('unknown');
  const [customer, setCustomer] = useState<Order['customer_type']>('unknown');
  const [filter, setFilter] = useState(() => kyivDate(0));
  const [advance, setAdvance] = useState('');
  const editorTitle = useRef<HTMLHeadingElement>(null);
  const selectedId = selected?.id;

  useEffect(() => {
    if (creating || selectedId) editorTitle.current?.focus();
  }, [creating, selectedId]);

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
    setCreating(null);
    setSelected(order);
    setAdvance(order.advance === null ? '' : String(order.advance));
  }

  function share(token: string) {
    return window.location.origin + '/order#' + token;
  }

  function startOrder(mode: 'new' | 'personal') {
    setSelected(null);
    setCreating(mode);
    setDetails(filter ? { date: filter } : {});
    setChannel('unknown');
    setCustomer('unknown');
    setError('');
    setNotice('');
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
        <button type="button" disabled={busy} onClick={() => startOrder('new')}>Нове замовлення</button>
        <button type="button" disabled={busy} onClick={() => startOrder('personal')}>Персональне замовлення</button>
        <button type="button" disabled={busy} onClick={() => void run(refresh)}>Оновити</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          await api({ action: 'logout' }); setAuthenticated(false); setOrders([]); setStats([]); setSelected(null); setCreating(null);
        })}>Вийти</button>
      </div>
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
      {creating && <section key={creating} className="ko-panel">
        <h2 ref={editorTitle} tabIndex={-1}>{creating === 'personal' ? 'Персональне замовлення' : 'Нове замовлення'}</h2>
        <OrderFields value={details} change={setDetails} />
        <BouquetPhoto value={details.bouquetPhoto || ''} change={photo => setDetails(previous => ({ ...previous, bouquetPhoto: photo }))} />
        <Select label="Канал продажу" value={channel} options={channels} change={setChannel} />
        <Select label="Клієнт" value={customer} options={customerTypes} change={setCustomer} />
        <div className="ko-actions">
          <button disabled={busy} onClick={() => void run(async () => {
            const data = await api({ action: 'create', draft: creating === 'personal', details, channel, customer_type: customer });
            open(data.order); await refresh();
          })}>{creating === 'personal' ? 'Створити посилання для клієнта' : 'Зберегти замовлення'}</button>
          <button onClick={() => setCreating(null)}>Закрити</button>
        </div>
      </section>}
      {selected && <form className="ko-panel" onSubmit={event => {
        event.preventDefault();
        void run(async () => {
          const data = await api({ ...selected, action: 'update', advance });
          open(data.order); setNotice('Зміни збережено.'); await refresh();
        });
      }}>
        <h2 ref={editorTitle} tabIndex={-1}>{stages[selected.stage]}</h2>
        <OrderFields value={selected.details} change={value => setSelected({ ...selected, details: value })} />
        <BouquetPhoto key={selected.id} value={selected.details.bouquetPhoto || ''} change={photo => setSelected(previous => previous?.id === selected.id ? { ...previous, details: { ...previous.details, bouquetPhoto: photo } } : previous)} />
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
