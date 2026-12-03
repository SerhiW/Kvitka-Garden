'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { channels, customerTypes, fields, payments, stages, type Details, type Order } from './flower-order-fields';
import { balance, displayDate, money, orderNumber, OrderSummary, SalesStats, total, type Daily } from './OrderDashboard';
import Calendar from './OrderCalendar';
import OrderMap from './OrderMap';
import './flower-orders.css';

const endpoint = '/api/flower-orders';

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
    'address', 'addressExtra', 'mapPin', 'date', 'time', 'bouquet', 'budgetMin', 'budgetMax', 'wishes', 'orderTotal', 'deliveryFee', 'bouquetPhoto', 'cardChoice', 'card', 'comment', 'internalNote', 'consent'];
  const sortedFields = [...fields].sort(([first], [second]) => order.indexOf(first) - order.indexOf(second));

  return <div className="ko-grid">
    {sortedFields.filter(([key]) => {
      if (key === 'bouquetPhoto' || key === 'consent') return false;
      if (key === 'deliveryFee') return value.method === 'delivery';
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
          </select> : key === 'card' || key === 'comment' || key === 'internalNote' ?
            <textarea rows={2} maxLength={max} required={mandatory} value={selected} onChange={event => set(event.target.value)} /> :
            <input type={type} inputMode={key === 'orderTotal' || key === 'deliveryFee' ? 'decimal' : undefined} maxLength={max} required={mandatory}
              placeholder={key === 'name' ? '@username або ім’я' : key === 'mapPin' ? 'https://maps.app.goo.gl/…' : undefined}
              value={selected} onChange={event => set(event.target.value)} />}
        </label>
        {key === 'method' && value.method === 'pickup' &&
          <p>Львів, вул. Тракт Глинянський, 1Е. <a href={pickupMaps} target="_blank" rel="noreferrer">Відкрити карту</a></p>}
        {key === 'mapPin' && <details><summary>Позначити місце на карті</summary>
          <OrderMap value={selected} change={set} />
        </details>}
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

function PaymentTotals({ details, payment, advance }: {
  details: Details; payment: Order['payment']; advance: string;
}) {
  const sum = total(details);
  const paid = payment === 'partial' ? Number(advance) || 0 : 0;
  const rest = payment === 'paid' ? 0 : sum === null ? null : Math.max(0, (Math.round(sum * 100) - Math.round(paid * 100)) / 100);
  return <div className="ko-payment-totals">
    <p>Загальна вартість <strong>{sum === null ? '—' : money.format(sum)}</strong></p>
    <p>Залишок до оплати <strong>{rest === null ? '—' : money.format(rest)}</strong></p>
  </div>;
}

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Daily[]>([]);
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
  const [newPayment, setNewPayment] = useState<Order['payment']>('unpaid');
  const editorTitle = useRef<HTMLHeadingElement>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<Order | null>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [width, setWidth] = useState<'58' | '80'>('80');
  const [retention, setRetention] = useState(90);
  const [baseline, setBaseline] = useState('');
  const selectedId = selected?.id;
  const today = kyivDate(0);
  const search = query.trim().toLocaleLowerCase().replace(/^[@№]/, '');
  const phoneDigits = search.replace(/\D/g, '');
  const booked = orders.filter(order => order.stage !== 'draft' && order.stage !== 'cancelled');
  const shown = orders.filter(order => search
    ? [order.details.name, order.details.recipient, orderNumber(order)].some(value => value?.toLocaleLowerCase().includes(search)) ||
      Boolean(phoneDigits && /^[+\d ()-]+$/.test(search) && [order.details.phone, order.details.recipientPhone].some(value => value?.replace(/\D/g, '').includes(phoneDigits)))
    : !filter || order.details.date === filter)
    .sort((a, b) => (a.details.date || '9999').localeCompare(b.details.date || '9999') ||
      (a.details.time || '99:99').localeCompare(b.details.time || '99:99'));
  const snapshot = creating ? JSON.stringify([details, channel, customer, advance, newPayment]) : JSON.stringify([selected, advance]);
  const dirty = Boolean((creating || selected) && snapshot !== baseline);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!receipt) return;
    const finish = () => setReceipt(null);
    window.addEventListener('afterprint', finish, { once: true });
    window.print();
    return () => window.removeEventListener('afterprint', finish);
  }, [receipt]);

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
    const fragment = window.location.hash;
    const key = new URLSearchParams(fragment.slice(1)).get('access');
    if (key !== null) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const session = key ? api({ action: 'login', password: key }) : Promise.resolve();
    session.then(() => fetch(endpoint, { cache: 'no-store' })).then(async response => {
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
    const amount = order.advance === null ? '' : String(order.advance);
    setAdvance(amount);
    setBaseline(JSON.stringify([order, amount]));
  }

  function share(token: string) {
    return window.location.origin + '/order#' + token;
  }

  function startOrder(mode: 'new' | 'personal') {
    setSelected(null);
    setCreating(mode);
    const initial: Details = { method: 'delivery', recipientType: 'self', ...(filter ? { date: filter } : {}) };
    setDetails(initial);
    setAdvance('');
    setNewPayment('unpaid');
    setBaseline(JSON.stringify([initial, 'unknown', 'unknown', '', 'unpaid']));
    setChannel('unknown');
    setCustomer('unknown');
    setError('');
    setNotice('');
  }

  function mayLeave() { return !dirty || window.confirm('Відкинути незбережені зміни?'); }

  function changeOrder(order: Order, action: 'markSeen' | 'complete' | 'cancel' | 'delete') {
    if (!mayLeave()) return;
    if ((action === 'delete' || action === 'cancel') &&
      !window.confirm(action === 'delete' ? 'Видалити замовлення назавжди та вилучити його зі статистики?' : 'Скасувати це замовлення?')) return;
    void run(async () => {
      await api({ action, id: order.id, revision: order.revision, seen: !order.seen });
      setSelected(null);
      setCreating(null);
      setView(null);
      await refresh();
    });
  }

  return <main className="ko ko-admin">
    <h1>Kvitka.garden</h1>
    <p>Управління замовленнями</p>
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
        <button type="button" disabled={busy} onClick={() => { if (mayLeave()) startOrder('new'); }}>Нове замовлення</button>
        <button type="button" disabled={busy} onClick={() => { if (mayLeave()) startOrder('personal'); }}>Персональне замовлення</button>
        <button type="button" disabled={busy} onClick={() => void run(refresh)}>Оновити</button>
        <button type="button" disabled={busy} onClick={() => { if (mayLeave()) void run(async () => {
          await api({ action: 'logout' }); setAuthenticated(false); setOrders([]); setStats([]); setSelected(null); setCreating(null);
        }); }}>Вийти</button>
      </div>
      <div className="ko-dashboard-grid">
        <div>На сьогодні<strong>{booked.filter(order => order.details.date === today).length}</strong></div>
        <div>Неопрацьовані<strong>{booked.filter(order => !order.seen).length}</strong></div>
        <div>Майбутні<strong>{booked.filter(order => (order.details.date ?? '') > today).length}</strong></div>
      </div>
      <section className="ko-panel">
        <h2>Календар замовлень</h2>
        <Calendar selected={filter} select={date => { setFilter(date); setQuery(''); }} orders={orders} today={today} />
      </section>
      <section className="ko-panel">
        <label>Пошук за ніком, іменем, телефоном або номером замовлення
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <h2>{search ? 'Результати пошуку' : filter ? 'Замовлення на ' + displayDate(filter) : 'Усі замовлення'} · {shown.length}</h2>
        {shown.length === 0 && <p>Замовлень немає.</p>}
        <ul className="ko-order-cards">
          {shown.map(order => <li key={order.id}>
            <strong>{order.details.time || 'Без часу'} · №{orderNumber(order)}</strong>
            <p>{order.details.name || 'Без імені'} · {stages[order.stage]} · {order.seen ? 'Опрацьовано' : 'Неопрацьовано'}</p>
            <p>{order.details.method === 'delivery' ? 'Доставка' : order.details.method === 'pickup' ? 'Самовивіз' : 'Спосіб не обрано'} · {payments[order.payment]}
              {total(order.details) !== null && ' · ' + money.format(total(order.details)!)}</p>
            {order.payment === 'partial' && <p>Передоплата {money.format(order.advance ?? 0)}
              {balance(order) !== null && ' · Залишок ' + money.format(balance(order)!)}</p>}
            <div className="ko-actions">
              <button type="button" onClick={() => setView(view?.id === order.id ? null : order)}>Деталі</button>
              <button type="button" onClick={() => { if (mayLeave()) open(order); }}>Редагувати</button>
              <button type="button" onClick={() => setReceipt({ ...order })}>Друк</button>
              {order.stage !== 'draft' && <button type="button" disabled={busy} onClick={() => changeOrder(order, 'markSeen')}>
                {order.seen ? 'Зняти позначку' : 'Опрацьовано'}
              </button>}
            </div>
            {view?.id === order.id && <OrderSummary order={order} />}
          </li>)}
        </ul>
      </section>
      {creating && <form key={creating} className="ko-panel" onSubmit={event => {
        event.preventDefault();
        void run(async () => {
          const data = await api({ action: 'create', draft: creating === 'personal', details, channel, customer_type: customer, payment: newPayment, advance });
          open(data.order); await refresh();
        });
      }}>
        <h2 ref={editorTitle} tabIndex={-1}>{creating === 'personal' ? 'Персональне замовлення' : 'Нове замовлення'}</h2>
        <OrderFields value={details} change={setDetails} />
        <BouquetPhoto value={details.bouquetPhoto || ''} change={photo => setDetails(previous => ({ ...previous, bouquetPhoto: photo }))} />
        <Select label="Канал продажу" value={channel} options={channels} change={setChannel} />
        <Select label="Клієнт" value={customer} options={customerTypes} change={setCustomer} />
        <Select label="Оплата" value={newPayment} options={payments} change={setNewPayment} />
        {newPayment === 'partial' && <label>Сума передоплати, грн<input type="number" required min="0.01" step="0.01" value={advance} onChange={event => setAdvance(event.target.value)} /></label>}
        <PaymentTotals details={details} payment={newPayment} advance={advance} />
        <button type="button" onClick={() => { if (mayLeave()) setCreating(null); }}>Закрити</button>
        {dirty && <div className="ko-save"><button disabled={busy}>{creating === 'personal' ? 'Створити посилання для клієнта' : 'Зберегти дані'}</button></div>}
        {!dirty && creating === 'personal' && <div className="ko-actions"><button disabled={busy}>Створити посилання для клієнта</button></div>}
      </form>}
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
        <PaymentTotals details={selected.details} payment={selected.payment} advance={advance} />
        <label className="ko-check"><input type="checkbox" checked={selected.seen}
          onChange={event => setSelected({ ...selected, seen: event.target.checked })} /> Повідомлення переглянуто</label>
        {selected.share_token && <label>Посилання для клієнта
          <input readOnly value={share(selected.share_token)} onFocus={event => event.currentTarget.select()} />
          <button type="button" onClick={() => void run(async () => {
            await navigator.clipboard.writeText(share(selected.share_token!)); setNotice('Посилання скопійовано.');
          })}>Скопіювати</button>
        </label>}
        <div className="ko-actions">
          {selected.stage !== 'completed' && selected.stage !== 'cancelled' && selected.stage !== 'draft' &&
            <button type="button" disabled={busy} onClick={() => changeOrder(selected, 'complete')}>Виконано</button>}
          {selected.stage !== 'cancelled' && selected.stage !== 'draft' &&
            <button type="button" disabled={busy} onClick={() => changeOrder(selected, 'cancel')}>Скасувати</button>}
          <button type="button" disabled={busy} onClick={() => changeOrder(selected, 'delete')}>Видалити</button>
          <button type="button" onClick={() => { if (mayLeave()) setSelected(null); }}>Закрити</button>
        </div>
        {dirty && <div className="ko-save"><button disabled={busy}>Зберегти дані</button></div>}
      </form>}
      <SalesStats rows={stats} today={today} />
      <section className="ko-panel">
        <h2>Налаштування та історія</h2>
        <label>Ширина бланка<select value={width} onChange={event => setWidth(event.target.value === '58' ? '58' : '80')}>
          <option value="58">58 мм</option><option value="80">80 мм</option>
        </select></label>
        <label>Очистити історію завершених і скасованих замовлень<select value={retention} onChange={event => setRetention(Number(event.target.value))}>
          <option value="30">Старші за 30 днів</option><option value="90">Старші за 90 днів</option>
          <option value="180">Старші за 180 днів</option><option value="365">Старші за 1 рік</option>
          <option value="0">Уся завершена історія до сьогодні</option>
        </select></label>
        <p>Статистика зберігається після очищення.</p>
        <button type="button" disabled={busy} onClick={() => {
          if (!mayLeave() || !window.confirm('Безповоротно видалити персональні дані завершених і скасованих замовлень за вибраний період?')) return;
          void run(async () => {
            const data = await api({ action: 'clearHistory', days: retention });
            setSelected(null); setCreating(null); setView(null); setReceipt(null);
            await refresh(); setNotice('Очищено замовлень: ' + data.removed);
          });
        }}>Очистити історію</button>
      </section>
      {receipt && <div className={'ko-receipt ko-receipt-' + width}>
        <h1>KVITKA.GARDEN</h1>
        <h2>Замовлення №{orderNumber(receipt)}</h2>
        <OrderSummary order={receipt} />
        <p>□ Букет підготовлено</p><p>□ Замовлення виконано</p>
      </div>}
    </>}
  </main>;
}
