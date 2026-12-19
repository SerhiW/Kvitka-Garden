'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { addressConfirmation, channels, customerTypes, deliveryAddressLimit, fields, payments, type Details, type Order } from './flower-order-fields';
import { balance, displayDate, money, orderNumber, OrderSummary, SalesStats, total, type Daily } from './OrderDashboard';
import Calendar from './OrderCalendar';
import OrderMap from './OrderMap';
import './flower-orders.css';

const endpoint = '/api/flower-orders';

async function api(body?: object, statsOnly = false) {
  const response = await fetch(statsOnly ? endpoint + '?stats=1' : endpoint, {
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

function kyivDate(offset: number) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const part = (key: string) => Number(parts.find(entry => entry.type === key)?.value);
  return new Date(Date.UTC(part('year'), part('month') - 1, part('day') + offset)).toISOString().slice(0, 10);
}

const paymentPurpose = 'За квіти для найдорожчих';
const contactStorageKey = 'kvitka-order-contact';
const customerDefaults: Details = { method: 'delivery', recipientType: 'self' };
const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

type ChangeDetail = (key: keyof Details, value: string) => void;

function changeFormDetail(details: Details, key: keyof Details, value: string): Details {
  const updated = { ...details, [key]: value };
  if (key === 'address') delete updated.addressExtra;
  if (key === 'recipientType' && value === 'self') delete updated.addressToConfirm;
  return updated;
}

function CustomerFields({ details, change, phoneRequired, allowPast, contactOptions }: {
  details: Details; change: ChangeDetail; phoneRequired?: boolean; allowPast?: boolean; contactOptions?: ReactNode;
}) {
  const [showPin, setShowPin] = useState(false);
  const [showDate, setShowDate] = useState(false);
  const addressHint = useId();
  const dateInput = useRef<HTMLInputElement>(null);
  const [hour, minute] = (details.time || ':').split(':');
  const availableMinutes = !minute || minutes.includes(minute) ? minutes : [...minutes, minute].sort();
  const delivery = details.method === 'delivery';
  const otherRecipient = details.recipientType === 'other';
  const confirmAddress = otherRecipient && details.addressToConfirm === 'yes';
  const today = kyivDate(0);
  const tomorrow = kyivDate(1);

  const pin = showPin || Boolean(details.mapPin);
  const customDate = showDate || Boolean(details.date && ![today, tomorrow].includes(details.date));
  return <>
    <section>
      <h2>Замовник</h2>
      <div className="ko-grid">
        <label>Ім’я або Instagram<input value={details.name || ''} maxLength={100} autoComplete="name"
          placeholder="@username або ім’я" onChange={e => change('name', e.target.value)} /></label>
        <label>Номер телефону<input type="tel" value={details.phone || ''} maxLength={30}
          autoComplete="tel" required={phoneRequired} pattern=".*[0-9].*" onChange={e => change('phone', e.target.value)} /></label>
      </div>
      {contactOptions}
    </section>
    <section>
      <h2>Отримання замовлення</h2>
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
              required={phoneRequired && confirmAddress}
              onChange={e => change('recipientPhone', e.target.value)} /></label>
          </div>}
        </fieldset>
        <fieldset>
          <legend>Адреса доставки</legend>
          {otherRecipient && <label className="ko-check ko-address-choice"><input type="checkbox" checked={confirmAddress}
            onChange={e => change('addressToConfirm', e.target.checked ? 'yes' : '')} />
            Уточніть адресу в отримувача</label>}
          {confirmAddress ? <p className="ko-form-note">
            Зателефонуємо отримувачу за вказаним номером.
          </p> : <>
            <label>Повна адреса<textarea rows={2} autoComplete="street-address" aria-describedby={addressHint}
              value={[details.address, details.addressExtra].filter(Boolean).join(', ')}
              maxLength={deliveryAddressLimit} onChange={e => change('address', e.target.value)} /></label>
            <p id={addressHint} className="ko-form-note">
              Населений пункт, вулиця, будинок. За потреби додайте квартиру, під’їзд і поверх.
            </p>
            <label className="ko-check"><input type="checkbox" checked={pin} onChange={e => {
              setShowPin(e.target.checked);
              if (!e.target.checked) change('mapPin', '');
            }} /> Позначити місце доставки на карті</label>
            {pin && <OrderMap value={details.mapPin || ''} change={url => change('mapPin', url)} />}
          </>}
        </fieldset>
      </> : <fieldset>
        <legend>Адреса самовивозу</legend>
        <p>Львів, вул. Тракт Глинянський, 1Е.</p>
        <iframe className="ko-inline-map" title="Карта самовивозу Kvitka Garden" loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src="https://maps.google.com/maps?q=Львів,%20вул.%20Тракт%20Глинянський,%201Е&z=16&output=embed" />
      </fieldset>}
    </section>
    <section>
      <h2>Дата й час</h2>
      <div className="ko-actions ko-date-options" role="group" aria-label="Швидкий вибір дати">
        <button type="button" aria-pressed={!customDate && details.date === today} onClick={() => {
          setShowDate(false); change('date', kyivDate(0));
        }}>Сьогодні</button>
        <button type="button" aria-pressed={!customDate && details.date === tomorrow} onClick={() => {
          setShowDate(false); change('date', kyivDate(1));
        }}>Завтра</button>
        <button type="button" aria-pressed={customDate} onClick={() => {
          if (!customDate) change('date', '');
          setShowDate(true);
          requestAnimationFrame(() => {
            const input = dateInput.current;
            input?.focus();
          });
        }}>Інша дата</button>
      </div>
      <div className="ko-order-date">
        {customDate && <label>Дата<input ref={dateInput} type="date" min={allowPast ? undefined : today} required={phoneRequired} value={details.date || ''}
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
      {delivery && allowPast && <p>Доставку на точний час узгоджуємо заздалегідь. Якщо це неможливо, доставимо якомога ближче до бажаного часу.</p>}
    </section>
  </>;
}

function OrderCardFields({ details, change }: { details: Details; change: ChangeDetail }) {
  return <>
    <section>
      <h2>Листівка й коментар</h2>
      <label className="ko-check"><input type="checkbox" checked={details.cardChoice === 'yes'}
        onChange={e => change('cardChoice', e.target.checked ? 'yes' : 'no')} /> Так, додати листівку</label>
      {details.cardChoice === 'yes' && <label>Текст листівки<textarea rows={3} maxLength={300}
        value={details.card || ''} onChange={e => change('card', e.target.value)} /></label>}
      <label>Додатковий коментар<textarea placeholder="За потреби…" rows={3} maxLength={500}
        value={details.comment || ''} onChange={e => change('comment', e.target.value)} /></label>
    </section>
  </>;
}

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
  const [hasDraftPreferences, setHasDraftPreferences] = useState(false);
  const [rememberContact, setRememberContact] = useState(true);
  const [hasStoredContact, setHasStoredContact] = useState(false);

  // Initialize from the browser URL and saved contact after hydration.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const share = window.location.hash.slice(1);
    const params = new URLSearchParams(window.location.search);
    const nickname = params.get('ig')?.trim().replace(/^@/, '');
    const instagram = nickname && /^[a-zA-Z0-9._]{1,30}$/.test(nickname) ? '@' + nickname : '';
    let contact: Pick<Details, 'name' | 'phone'> = {};
    try {
      const stored = JSON.parse(window.localStorage.getItem(contactStorageKey) ?? 'null');
      if (stored?.remember === false) setRememberContact(false);
      if (stored?.remember === true && typeof stored.phone === 'string' && stored.phone) {
        contact = {
          name: typeof stored.name === 'string' ? stored.name.slice(0, 100) : '',
          phone: stored.phone.slice(0, 30),
        };
        setHasStoredContact(true);
      }
    } catch {
      // The order form remains usable when browser storage is unavailable.
    }
    setChannel(params.get('source') === 'instagram' || instagram ? 'instagram' : 'website');
    setRequestId(crypto.randomUUID());
    setToken(share);
    if (!share) {
      const bouquet = params.get('bouquet')?.trim().slice(0, 300);
      const matchingContact = !instagram || instagram.toLowerCase() === contact.name?.toLowerCase() ? contact : {};
      setDetails({ ...customerDefaults, ...matchingContact, name: instagram || matchingContact.name, bouquet });
      setBusy(false);
      return;
    }
    api({ action: 'prefill', token: share }).then(({ details: draft }) => {
      setDetails({
        ...customerDefaults, ...draft, name: draft.name || instagram, consent: '',
        recipientType: draft.recipientType || (draft.recipient || draft.recipientPhone ? 'other' : 'self'),
        cardChoice: draft.cardChoice || (draft.card ? 'yes' : 'no'),
      });
      setHasDraftPreferences(Boolean(draft.budgetMin || draft.budgetMax || draft.wishes));
    }).catch(reason => {
      setBlocked(true);
      setError(message(reason));
    }).finally(() => setBusy(false));
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function change(key: keyof Details, value: string) {
    setDetails(previous => changeFormDetail(previous, key, value));
  }

  function forgetContact() {
    setRememberContact(false);
    setHasStoredContact(false);
    try {
      window.localStorage.setItem(contactStorageKey, JSON.stringify({ remember: false }));
    } catch {
      // Storage can be disabled by the browser.
    }
    if (!token) setDetails(previous => ({ ...previous, name: '', phone: '' }));
  }

  function enableContactStorage() {
    setRememberContact(true);
    try {
      window.localStorage.removeItem(contactStorageKey);
    } catch {
      // Storage can be disabled by the browser.
    }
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
      if (details.recipientType !== 'other') delete submitted.addressToConfirm;
      if (submitted.addressToConfirm === 'yes') {
        delete submitted.address;
        delete submitted.addressExtra;
        delete submitted.mapPin;
      }
      await api({ action: 'submit', details: submitted, token, id: requestId, channel });
      if (rememberContact) {
        try {
          window.localStorage.setItem(contactStorageKey, JSON.stringify({
            remember: true, name: details.name?.trim() ?? '', phone: details.phone?.trim() ?? '',
          }));
        } catch {
          // Saving contact details is optional and never blocks an order.
        }
      }
      setSaved(true);
    } catch (reason) {
      setError(message(reason));
    } finally { setBusy(false); }
  }

  return <main className="ko ko-client">
    <header className="ko-order-brand">
      <a href="https://www.kvitka.lviv.ua/">Kvitka.garden</a>
      {!saved && <>
        <h1>Оформлення замовлення</h1>
        <p>Ти на правильному шляху.</p>
      </>}
    </header>
    {saved ? <section className="ko-order-success" role="status">
      <h1>Замовлення отримали.</h1>
      <p className="mt-3 text-[var(--order-muted)]">Усе вийшло! Ти сьогодні молодець.</p>
      <picture className="ko-order-success-art">
        <source media="(prefers-reduced-motion: reduce)" srcSet="/kvitka-thank-you.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kvitka-thank-you-wink.webp" alt="Дякуємо за замовлення! Kvitka Garden" width={560} height={719} />
      </picture>
    </section> :
      <form onSubmit={submit} className="ko-panel ko-order-form">
        <fieldset disabled={busy || blocked}>
          {details.bouquet && <section>
            <h2>Вартість букету</h2>
            {details.bouquet.startsWith('Вітрина №') ? <><p>{details.bouquet.match(/•\s*(\d+\s*грн)/)?.[1] || 'уточніть у флориста'}</p></> : <p>{details.bouquet}</p>}
            {details.bouquetPhoto && <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={details.bouquetPhoto} alt="Фото букета" width={180} />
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
          <CustomerFields details={details} change={change} phoneRequired contactOptions={
            hasStoredContact ? <button type="button" className="ko-text-button" onClick={forgetContact}>
              Очистити збережені дані
            </button> : !rememberContact && <button type="button" className="ko-text-button" onClick={enableContactStorage}>
              Увімкнути автозаповнення
            </button>
          } />
          {details.method === 'delivery' && <section>
            <h2>Умови доставки</h2>
            <p><b>📍 м. Винники, с. Лисиничі, с. Підбірці та Тракт Глинянський</b><br />
              Від 1 000 грн — доставка безкоштовна.<br />
              До 1 000 грн — вартість доставки 200 грн.</p>
            <p><b>🚕 Інші райони Львова</b> — доставка службою таксі за її тарифами.</p>
            <p><b>🕒 Час доставки</b> у формі є орієнтовним. Доставка на конкретну годину можлива лише за попередньою домовленістю та за наявності такої можливості.</p>
          </section>}
          <OrderCardFields details={details} change={change} />
          <section>
            <h2>Реквізити для оплати</h2>
            {bankAccount ? <div className="ko-bank">
              <div><strong>ФОП Бабій Сергій Петрович</strong>
                <p>IBAN <span>{bankAccount}</span></p></div>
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
              {details.method === 'delivery' && <div>
                <h3>Доставка</h3>
                <p>Якщо потрібна доставка, перед оплатою уточніть, будь ласка, її вартість з нами в чаті.</p>
              </div>}
              {(!details.bouquet?.startsWith('Вітрина №') || !!details.orderTotal) && <div>
                <h3>Вартість букета</h3>
                <p>{details.orderTotal ? <strong>{details.orderTotal} грн</strong> : 'Вартість букета повідомимо в чаті.'}</p>
              </div>}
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
          <div className="ko-order-submit">
            <button className="ko-send-order" type="submit">{busy ? 'Зачекайте…' : 'Відправити замовлення'}</button>
            <p>Використовуємо надані дані для оформлення та виконання замовлення.</p>
          </div>
        </fieldset>
      </form>}
    {error && <p className="ko-error" role="alert">{error}</p>}
  </main>;
}

function Choices<T extends string>({ label, value, options, change }: {
  label: string; value: T; options: readonly T[]; change: (value: T) => void;
}) {
  const labels: Record<string, string> = { ...channels, ...customerTypes };
  return <fieldset className="ko-choice-group"><legend>{label}</legend>
    <div className="ko-order-options">
      {options.map(option => <label key={option}><input type="checkbox" checked={value === option}
        onChange={() => change(value === option ? 'unknown' as T : option)} /> {labels[option]}</label>)}
    </div>
  </fieldset>;
}

type Entry = { details: Details };

function AdminFields({ details, change, phoneRequired }: {
  details: Details; change: ChangeDetail; phoneRequired?: boolean;
}) {
  return <>
    <CustomerFields details={details} change={change} phoneRequired={phoneRequired} allowPast />
    <OrderCardFields details={details} change={change} />
  </>;
}

function OrderDetailRows({ order, change, classify, editing }: {
  order: Order; change: ChangeDetail; classify: (change: Partial<Order>) => void; editing: boolean;
}) {
  function row(key: string, label: string, value: ReactNode, editor?: ReactNode) {
    return <div className="ko-detail-row" key={key}>
      <dt>{label}</dt>
      <dd>{editing && editor ? editor : value || '—'}</dd>
    </div>;
  }
  const { details } = order;
  const [dueDraft, setDueDraft] = useState<string | null>(null);
  const [dueError, setDueError] = useState('');
  const remaining = balance(order);
  const choices: Partial<Record<keyof Details, Record<string, string>>> = {
    method: { delivery: 'Доставка', pickup: 'Самовивіз' },
    recipientType: { self: 'Замовник', other: 'Інший отримувач' },
    cardChoice: { yes: 'Так', no: 'Ні' },
    addressToConfirm: { yes: addressConfirmation },
  };
  const addressKeys = ['address', 'addressExtra', 'mapPin'];
  const deliveryKeys = ['recipientType', 'recipient', 'recipientPhone', 'addressToConfirm', ...addressKeys, 'deliveryFee'];
  const customerKeys: (keyof Details)[] = [
    'name', 'phone', 'method', 'recipientType', 'recipient', 'recipientPhone',
    'addressToConfirm', 'address', 'addressExtra', 'mapPin', 'date', 'time', 'cardChoice', 'card', 'comment',
  ];
  return <dl className="ko-summary ko-detail-rows">
    {fields.filter(([key]) => (customerKeys.includes(key) ||
      (['budgetMin', 'budgetMax', 'wishes'].includes(key) &&
        Boolean(details.budgetMin || details.budgetMax || details.wishes))) &&
      (details.method === 'delivery' || !deliveryKeys.includes(key)) &&
      (key !== 'addressToConfirm' || editing || details.addressToConfirm === 'yes') &&
      (details.addressToConfirm !== 'yes' || !addressKeys.includes(key)) &&
      (details.recipientType !== 'self' || !['recipient', 'recipientPhone'].includes(key)) &&
      (details.cardChoice !== 'no' || key !== 'card')).map(([key, label, type, limit]) => {
      const value = details[key] ?? '';
      const options = choices[key];
      let shown: ReactNode = options?.[value] ?? value;
      if (key === 'mapPin' && value.startsWith('https://')) shown = <a href={value} target="_blank" rel="noreferrer">Відкрити карту</a>;
      if ((key === 'phone' || key === 'recipientPhone') && value) shown = <a href={'tel:' + value}>{value}</a>;
      return row(key, label, shown,
          <label><span className="ko-visually-hidden">{label}</span>
            {options ? <select value={value} onChange={event => change(key, event.target.value)}>
              <option value="">—</option>
              {Object.entries(options).map(([code, title]) => <option key={code} value={code}>{title}</option>)}
            </select> : ['card', 'comment', 'internalNote', 'wishes'].includes(key) ?
              <textarea rows={2} maxLength={limit} value={value} onChange={event => change(key, event.target.value)} /> :
              <input type={type} maxLength={limit} value={value} onChange={event => change(key, event.target.value)} />}
          </label>);
    })}
    {row('due', 'До оплати', remaining === null ? '—' : money.format(remaining), order.payment !== 'paid' && <div>
      <label><span className="ko-visually-hidden">До оплати, грн</span><input type="number" min="0" step="0.01" max="99999999.99"
        value={dueDraft ?? remaining ?? ''} onChange={event => { setDueDraft(event.target.value); setDueError(''); }}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        onBlur={event => {
          if (dueDraft === null) return;
          if (!dueDraft || !event.currentTarget.validity.valid) { setDueError('Введіть коректну суму до оплати.'); return; }
          const bouquet = Math.round(Number(dueDraft) * 100) + Math.round((order.advance ?? 0) * 100) -
            Math.round(Number(details.deliveryFee?.replace(',', '.') || 0) * 100);
          if (bouquet < 0 || bouquet > 9999999999) { setDueError('Перевірте суму доставки та передоплати.'); return; }
          change('orderTotal', (bouquet / 100).toFixed(2));
          setDueDraft(null);
        }} /></label>
      {dueError && <p className="ko-error" role="alert">{dueError}</p>}
    </div>)}
    <div className="ko-detail-choices">
      <dt className="ko-visually-hidden">Класифікація замовлення</dt>
      <dd>
        <Choices<Order['channel']> label="Канал продажу" value={order.channel} options={['instagram', 'viber', 'phone']} change={channel => classify({ channel })} />
        <Choices<Order['customer_type']> label="Тип клієнта" value={order.customer_type} options={['first', 'repeat']} change={customer_type => classify({ customer_type })} />
      </dd>
    </div>
  </dl>;
}

function PaymentActions({ order, busy, save }: {
  order: Order; busy: boolean; save: (payment: Order['payment'], advance?: string) => void;
}) {
  const [partial, setPartial] = useState(order.payment === 'partial');
  const [amount, setAmount] = useState(order.advance == null ? '' : String(order.advance));
  return <div className="ko-payment-actions">
    <div className="ko-actions" role="group" aria-label="Статус оплати">
      <button type="button" className="ko-payment-unpaid" aria-pressed={order.payment === 'unpaid'} disabled={busy}
        onClick={() => { setPartial(false); if (order.payment !== 'unpaid') save('unpaid'); }}>Не оплачено</button>
      <button type="button" className="ko-payment-partial" aria-pressed={order.payment === 'partial'} disabled={busy}
        onClick={() => setPartial(!partial)}>Часткова оплата</button>
      <button type="button" className="ko-payment-paid" aria-pressed={order.payment === 'paid'} disabled={busy}
        onClick={() => { setPartial(false); if (order.payment !== 'paid') save('paid'); }}>Оплачено</button>
    </div>
    {partial && <form className="ko-actions" onSubmit={event => { event.preventDefault(); save('partial', amount); }}>
      <label>Сума передоплати, грн<input type="number" min="0.01" step="0.01" max="9999999999.99" required value={amount}
        onChange={event => setAmount(event.target.value)}
        onBlur={event => {
          if (event.currentTarget.validity.valid && Number(amount) !== order.advance &&
            !(event.relatedTarget instanceof HTMLElement && event.relatedTarget.closest('button'))) save('partial', amount);
        }} /></label>
      <button disabled={busy}>Застосувати</button>
    </form>}
  </div>;
}

const entryDraft = 'kvitka-admin-order-draft';

export function AdminOrders() { return <StaffOrders/>; }

export function StaffOrders({inventory}:{inventory?:ReactNode}) {
  const mobile=Boolean(inventory);
  const [tab,chooseTab]=useState(0);
  const [stockMounted,mountStock]=useState(false);
  const [stockCount,countStock]=useState<number|null>(null);
  const [focusList,focusOn]=useState('');
  useEffect(()=>{
    if(!mobile)return;
    function recover(){if(document.visibilityState==='visible'&&!document.querySelector('dialog[open]')&&Date.now()-last>180000){last=Date.now();setTick(v=>v+1)}}
    let last=Date.now();document.addEventListener('visibilitychange',recover);
    return ()=>document.removeEventListener('visibilitychange',recover);
  },[mobile]);
  const [tick,setTick]=useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Daily[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [baseline, setBaseline] = useState('');
  const [editingDetails, setEditingDetails] = useState(false);
  const newOrderDialog = useRef<HTMLDialogElement>(null);
  const detailsDialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState(() => [kyivDate(0)]);
  const [undated, setUndated] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [retention, setRetention] = useState(90);
  const [link, setLink] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const statistics = useRef<HTMLDialogElement>(null);
  const historyDialog = useRef<HTMLDialogElement>(null);
  const paymentDialog = useRef<HTMLDialogElement>(null);
  const [paymentId, setPaymentId] = useState('');
  const paymentOrder = orders.find(order => order.id === paymentId);
  const today = kyivDate(0);
  const snapshot = JSON.stringify(selected);
  const dirty = Boolean(selected && snapshot !== baseline);
  const booked = orders.filter(order => order.stage !== 'draft' && order.stage !== 'cancelled');
  const deliveries = booked.filter(({ stage, details }) => stage !== 'completed' &&
    details.method === 'delivery' && details.date && filter.includes(details.date))
    .sort((a, b) => (a.details.date ?? '').localeCompare(b.details.date ?? '') ||
      (a.details.time || '99:99').localeCompare(b.details.time || '99:99'));
  const shown = orders.filter(order => order.id === selected?.id ||
    (order.details.date ? filter.includes(order.details.date) : undated))
    .sort((a, b) => (a.details.date ?? '').localeCompare(b.details.date ?? '') ||
      (a.details.time || '99:99').localeCompare(b.details.time || '99:99'));

  const alerts=orders.filter((o:Order & {notification?:string})=>o.notification && o.notification!=='sent');
  useEffect(()=>{
    if(!authenticated||busy)return;
    const url=new URL(window.location.href),id=url.searchParams.get('order'),action=url.searchParams.get('do');
    if(!id||!action)return;
    window.history.replaceState(null,'',url.pathname);
    const o=orders.find(row=>row.id===id);
    if(!o||o.stage==='cancelled'||o.stage==='draft'){setError('Це замовлення недоступне.');return}
    if(action==='details'){setSelected(o);setBaseline(JSON.stringify(o));detailsDialog.current?.showModal();return}
    if(action==='payment'){setPaymentId(o.id);paymentDialog.current?.showModal();return}
    if(action!=='complete'&&action!=='confirm')return;
    if(o.stage==='completed'||(action==='confirm'&&o.stage==='confirmed')){setNotice('Цю дію вже виконано.');return}
    if(!window.confirm([action==='confirm'?'Підтвердити замовлення':'Завершити замовлення','№'+orderNumber(o),o.details.name,o.details.date,o.details.time,payments[o.payment]].filter(Boolean).join(' · ')+'?'))return;
    void run(async()=>{await api({action,id,revision:o.revision});await refresh();setNotice('Замовлення №'+orderNumber(o)+(action==='confirm'?' підтверджено.':' виконано.'))});
  },[authenticated,busy,orders]);
  useEffect(()=>{
    if(!authenticated||!mobile||tab!==0)return;
    let live=true;
    fetch('/api/showcase',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(items=>{if(live)countStock(Array.isArray(items)?items.length:null)}).catch(()=>{if(live)countStock(null)});
    if(tick)api().then(data=>{if(live)setOrders(data.orders)}).catch(()=>{if(live)setError('Оновіть дані або увійдіть повторно.')});
    return ()=>{live=false};
  },[authenticated,tab,mobile,tick]);
  const liveOrders=booked.filter(o=>o.stage!=='completed');
  const daily=liveOrders.filter(o=>o.details.date===today);
  const pending=liveOrders.filter(o=>o.stage==='new');
  const unpaid=liveOrders.filter(o=>o.payment!=='paid');
  const dispatch=daily.filter(o=>o.details.method==='delivery');
  const schedule=(focusList==='new'?pending:focusList==='due'?unpaid:focusList==='delivery'?dispatch:daily).slice().sort((a,b)=>((a.details.date||'9999')+(a.details.time||'99')).localeCompare((b.details.date||'9999')+(b.details.time||'99')));
  function navigate(i:number){
    if(i===2){startOrder();return}
    if(i===3)mountStock(true);
    if(i===0){setTick(v=>v+1);focusOn('')}
    chooseTab(i);window.scrollTo(0,0);
  }
  const navigation=['Головна','Календар','Створити','Вітрина','Меню'];
  const paths=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M4 5H20V21H4Z M4 10H20 M8 3V7 M16 3V7 M8 14H10 M14 14H16 M8 17H10','M12 4V20 M4 12H20','M12 21V13 M12 20Q5 20 4 15Q11 15 12 20 M12 18Q14 14 20 14Q18 19 12 18 M12 13Q5 13 5 4L9 6L12 2L15 6L19 4Q19 13 12 13Z','M4 6H20 M4 12H20 M4 18H20'];
  async function refresh() {
    const data = await api();
    setOrders(data.orders);
    setStats(data.stats);
    setAuthenticated(true);
  }

  useEffect(() => {
    const key = new URLSearchParams(window.location.hash.slice(1)).get('access');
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

  useEffect(() => {
    if (!authenticated) return;
    try {
      const draft = sessionStorage.getItem(entryDraft);
      if (draft) setEntry(JSON.parse(draft) as Entry);
    } catch { /* Browser storage can be disabled. */ }
  }, [authenticated]);

  function updateEntry(value: Entry | null) {
    setEntry(value);
    try {
      if (value) sessionStorage.setItem(entryDraft, JSON.stringify(value));
      else sessionStorage.removeItem(entryDraft);
    } catch { /* Browser storage can be disabled. */ }
  }

  useEffect(() => {
    if (!selected || !dirty || busy || saveFailed) return;
    const draft = selected;
    const timer = window.setTimeout(async () => {
      setBusy(true);
      setError('');
      try {
        const { order } = await api({ ...draft, action: 'update' }) as { order: Order };
        setOrders(old => old.map(item => item.id === order.id ? order : item));
        setSelected(current => {
          if (current?.id !== order.id) return current;
          return { ...current, revision: order.revision };
        });
        setBaseline(JSON.stringify({ ...draft, revision: order.revision }));
        setNotice('Зміни збережено.');
      } catch (reason) {
        setSaveFailed(true);
        setError(message(reason));
      } finally { setBusy(false); }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [selected, dirty, busy, saveFailed]);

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


  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await operation(); } catch (reason) { setError(message(reason)); }
    finally { setBusy(false); }
  }

  function startOrder() {
    if (dirty || busy) return;
    setSelected(null);
    setLink('');
    if (!entry) updateEntry({ details: { ...customerDefaults, ...(filter.length === 1 ? { date: filter[0] } : {}) } });
    newOrderDialog.current?.showModal();
  }

  function open(order: Order) {
    if (dirty || busy) return;
    setSelected(order);
    setEditingDetails(false);
    detailsDialog.current?.showModal();
    setBaseline(JSON.stringify(order));
    setSaveFailed(false);
  }

  function edit(change: Partial<Order>) {
    setSelected(current => current && { ...current, ...change });
    setSaveFailed(false);
    setNotice('');
  }

  function changeOrder(order: Order, action: 'complete' | 'delete' | 'cancel' | 'confirm') {
    if (dirty || busy) return;
    if(action==='cancel'&&!window.confirm('Скасувати замовлення? Активний резерв повернеться на вітрину.'))return;
    if (action === 'delete' && !window.confirm('Видалити це замовлення назавжди? Його буде вилучено зі статистики, а наступні номери зменшаться на один.')) return;
    void run(async () => {
      await api({ action, id: order.id, revision: order.revision });
      if (selected?.id === order.id) setSelected(null);
      if (selected?.id === order.id) detailsDialog.current?.close();
      await refresh();
    });
  }

  function share(token: string) { return window.location.origin + '/order#' + token; }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry || busy) return;
    const draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'link';
    void run(async () => {
      const { order } = await api({ action: 'create', draft, details: entry.details }) as { order: Order };
      updateEntry(null);
      newOrderDialog.current?.close();
      if (order.share_token) setLink(share(order.share_token));
      if (order.details.date) setFilter(dates => dates.includes(order.details.date!) ? dates : [...dates, order.details.date!]);
      else setUndated(true);
      setNotice(order.share_token ? 'Посилання готове.' : 'Замовлення створено.');
      await refresh();
    });
  }

  const creationForm = entry && <form className="ko-panel ko-order-form" onSubmit={create}>
    <fieldset disabled={busy}>
      <AdminFields details={entry.details} phoneRequired
        change={(key, value) => updateEntry({ ...entry, details: changeFormDetail(entry.details, key, value) })} />
      <div className="ko-actions">
        <button type="submit">Створити нове замовлення</button>
        <button type="submit" value="link" formNoValidate>Створити посилання для клієнта</button>
      </div>
    </fieldset>
  </form>;

  return <main className={mobile?'ko ko-admin kg-app':'ko ko-admin'}>
    {mobile?<header className="kg-brand"><h1>Kvitka.garden</h1><small>Кабінет флориста</small></header>:<><h1>Kvitka.garden</h1><p>Управління замовленнями</p></>}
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
      {alerts.length>0&&<section className="ko-panel" role="status"><h2>Telegram · немає підтвердження надсилання</h2>
        {alerts.map((o:Order & {notification?:string})=><div key={o.id} className="ko-actions">
          <span>№{orderNumber(o)} · {o.notification==='pending'?'Очікуємо відповідь':'Помилка надсилання'}</span>
          <button type="button" disabled={busy||dirty} onClick={()=>{if(window.confirm('Надіслати ще раз? Якщо повідомлення вже надійшло, з’явиться дублікат.'))void run(async()=>{await api({action:'retryTelegram',id:o.id});await refresh()})}}>Повторити</button>
        </div>)}</section>}
      {mobile&&<>
        <nav aria-label="Робочі розділи" className="kg-dock">{navigation.map((name,i)=><button key={name} aria-current={tab===i?'page':undefined} disabled={busy||dirty} onClick={()=>navigate(i)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[i]}/></svg>{name}</button>)}</nav>
        {tab===0&&<div className="kg-home">
          <div className="kg-hero"><small>СЬОГОДНІ · {displayDate(today)}</small><h2>Робочий день</h2>
            <button onClick={()=>navigate(3)}>Букети в наявності · {stockCount??'…'}　→</button></div>
          <div className="kg-metrics">{[['','На сьогодні',daily.length],['delivery','Доставки сьогодні',dispatch.length],['new','Усі нові',pending.length],['due','Очікують оплати',unpaid.length]].map(([key,title,count])=><button key={key} aria-pressed={focusList===key} onClick={()=>focusOn(String(key))}><strong>{count}</strong>{title}</button>)}</div>
          <div className="kg-row"><h2>{focusList==='new'?'Нові замовлення':focusList==='due'?'До оплати':focusList==='delivery'?'Доставки сьогодні':'План на сьогодні'}</h2><button disabled={busy} onClick={()=>setTick(n=>n+1)}>Оновити</button></div>
          {!schedule.length&&<p className="ko-panel">У цьому списку немає замовлень.</p>}
          {schedule.map(o=><button className="kg-job" key={o.id} onClick={()=>open(o)}><strong>{o.details.time||'—'}<small>{o.details.date?displayDate(o.details.date):'Без дати'}</small></strong><span>{o.details.name||'Замовник'} · №{orderNumber(o)}<small>{o.details.method==='delivery'?'Доставка':'Самовивіз'} · {payments[o.payment]}</small></span>›</button>)}
        </div>}
        {stockMounted&&<div hidden={tab!==3} className="kg-stock">{inventory}</div>}
        {tab===4&&<section className="ko-panel kg-links"><h2>Швидкий доступ</h2>
          <a href="/order" target="_blank" rel="noopener">Форма для клієнта ↗</a>
          <button onClick={()=>void run(async()=>{await navigator.clipboard.writeText(location.origin+'/order');setNotice('Посилання скопійовано.')})}>Скопіювати посилання на форму</button>
          <a href="https://www.kvitka.lviv.ua/bukety-v-naiavnosti" target="_blank" rel="noopener">Вітрина покупця ↗</a>
          <button onClick={()=>void run(async()=>{await api({action:'logout'});window.location.replace('/app')})}>Вийти з кабінету</button>
        </section>}
      </>}
      <div hidden={mobile&&tab!==1}><div className="ko-admin-create">
        <div className="ko-actions">
        <button type="button" aria-haspopup="dialog" disabled={busy || dirty} onClick={startOrder}>Нове замовлення</button>
          <button type="button" disabled={busy || dirty} onClick={() => void run(refresh)}>Оновити</button>
        </div>
      </div>
      </div>
      <dialog ref={newOrderDialog} className="ko-stats-dialog" aria-labelledby="ko-new-order-heading"
        onCancel={event => { if (busy) event.preventDefault(); }}>
        <div className="ko-dialog-header">
          <h2 id="ko-new-order-heading">Нове замовлення</h2>
          <button type="button" disabled={busy} onClick={() => newOrderDialog.current?.close()}>Закрити</button>
        </div>
        {error && <p className="ko-error" role="alert">{error}</p>}
        {creationForm}
      </dialog>
      {link && <div className="ko-panel">
        <label>Посилання для клієнта<input readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>
        <button type="button" onClick={() => void run(async () => {
          await navigator.clipboard.writeText(link); setNotice('Посилання скопійовано.');
        })}>Скопіювати</button>
      </div>}
      <div hidden={mobile&&tab!==1}>
      <section className="ko-panel">
        <h2>Календар замовлень</h2>
        <Calendar selected={filter} select={setFilter} orders={booked} today={today} />
        {orders.some(order => !order.details.date) && <label className="ko-check">
          <input type="checkbox" checked={undated} onChange={event => setUndated(event.target.checked)} /> Показати замовлення без дати
        </label>}
      </section>
      <section className="ko-panel" style={{ backgroundColor: '#edf3e7', borderColor: '#cdddc2' }}>
        <h2>{filter.length === 1 ? 'Доставки на ' + displayDate(filter[0]) : 'Доставки за вибраними датами'} · {deliveries.length}</h2>
        {!deliveries.length && <p>{filter.length ? 'Невиконаних доставок немає.' : 'Виберіть дати в календарі.'}</p>}
        <ul className="ko-order-cards">
          {deliveries.map(order => {
            const d = order.details;
            const other = d.recipientType === 'other';
            const phone = other ? d.recipientPhone : d.phone;
            return <li key={order.id}>
              <strong>{filter.length > 1 && d.date && displayDate(d.date) + ' · '}{d.time || 'Час не вказано'} · №{orderNumber(order)}</strong>
              <p>{d.addressToConfirm === 'yes' ? addressConfirmation : [d.address, d.addressExtra].filter(Boolean).join(', ') || 'Адресу не вказано'}</p>
              <p>{(other ? d.recipient : d.name) || 'Отримувач'}{phone && <> · <a href={'tel:' + phone.replace(/[^+0-9]/g, '')}>{phone}</a></>}</p>
              <div className="ko-actions">
                <button type="button" aria-haspopup="dialog" disabled={busy || dirty} onClick={() => open(order)}>Деталі</button>
                {d.mapPin?.startsWith('https://') && <a href={d.mapPin} target="_blank" rel="noopener noreferrer">На карті</a>}
              </div>
            </li>;
          })}
        </ul>
      </section>
      <section className="ko-panel" style={{ backgroundColor: '#faf0e2', borderColor: '#e7d5bb' }}>
        <h2>{filter.length === 1 ? 'Замовлення на ' + displayDate(filter[0]) : 'Замовлення за вибраними датами'} · {shown.length}</h2>
        {shown.length === 0 && <p>{filter.length ? 'Замовлень немає.' : 'Виберіть дати в календарі.'}</p>}
        <ul className="ko-order-cards">
          {shown.map(order => <li key={order.id}>
            <strong>{order.details.date ? displayDate(order.details.date) : 'Без дати'} · {order.details.time || 'Без часу'} · №{orderNumber(order)}</strong>
            <p>{order.stage==='confirmed'&&'✓ Підтверджено · '}{order.details.name || 'Без імені'} · {order.details.method === 'delivery' ? 'Доставка' : 'Самовивіз'}
              {total(order.details) !== null && ' · ' + money.format(total(order.details)!)}</p>
            <div className="ko-actions">
              <button type="button" aria-haspopup="dialog" disabled={busy || dirty} onClick={() => open(order)}>Деталі</button>
              <button type="button" onClick={() => setReceipt({ ...order })}>Друк</button>
              <button type="button" className={'ko-payment-' + order.payment}
                disabled={busy || dirty} onClick={() => { setPaymentId(order.id); paymentDialog.current?.showModal(); }}>{payments[order.payment]}</button>
              <button type="button" disabled={busy || dirty} onClick={() => changeOrder(order, 'delete')}>Видалити</button>
            </div>

          </li>)}
        </ul>
      </section>
      </div>
      <dialog ref={detailsDialog} className="ko-stats-dialog ko-payment-dialog" aria-labelledby="ko-details-heading"
        onClose={() => { setSelected(null); setEditingDetails(false); }}
        onCancel={event => { if (dirty || busy) event.preventDefault(); }}>
        <div className="ko-dialog-header">
          <h2 id="ko-details-heading">Деталі замовлення{selected && ' №' + orderNumber(selected)}</h2>
          <div className="ko-actions">
            <button type="button" disabled={busy || dirty} aria-pressed={editingDetails}
              onClick={() => setEditingDetails(!editingDetails)}>{editingDetails ? 'Готово' : 'Редагувати'}</button>
            <button type="button" disabled={busy || dirty} onClick={() => detailsDialog.current?.close()}>Закрити</button>
          </div>
        </div>
        {error && <p className="ko-error" role="alert">{error}</p>}
        {selected && <>
              <OrderDetailRows key={selected.id} order={selected} classify={edit} editing={editingDetails} change={(key, value) => edit({ details: { ...selected.details, [key]: value } })} />
              {selected.share_token && <label>Посилання для клієнта<input readOnly
                value={share(selected.share_token)} onFocus={event => event.currentTarget.select()} /></label>}
              {selected.stage !== 'completed' && selected.stage !== 'cancelled' && selected.stage !== 'draft' &&
                <div className="ko-actions">
                  {selected.stage==='new'&&<button type="button" disabled={busy||dirty} onClick={()=>changeOrder(selected,'confirm')}>Підтвердити</button>}
                  <button type="button" disabled={busy||dirty} onClick={()=>changeOrder(selected,'complete')}>Завершити замовлення</button>
                  <button type="button" disabled={busy||dirty} onClick={()=>changeOrder(selected,'cancel')}>Скасувати замовлення</button>
                </div>}
              {dirty && <p role="status">{saveFailed ? 'Зміни ще не збережено.' : 'Автоматичне збереження…'}</p>}
              {saveFailed && <div className="ko-actions">
                <button type="button" disabled={busy} onClick={() => setSaveFailed(false)}>Повторити збереження</button>
                <button type="button" disabled={busy} onClick={() => { detailsDialog.current?.close(); setSaveFailed(false); }}>Відкинути зміни</button>
              </div>} 
        </>}
      </dialog>
      <dialog ref={statistics} className="ko-stats-dialog" aria-labelledby="ko-sales-heading">
        <button type="button" onClick={() => statistics.current?.close()}>Закрити</button>
        <SalesStats rows={stats} today={today} />
      </dialog>
      <dialog ref={historyDialog} className="ko-stats-dialog ko-payment-dialog" aria-labelledby="ko-history-heading">
        <h2 id="ko-history-heading">Історія</h2>
        {error && <p className="ko-error" role="alert">{error}</p>}
        <label>Очистити історію завершених і скасованих замовлень<select value={retention} onChange={event => setRetention(Number(event.target.value))}>
          <option value="30">Старші за 30 днів</option><option value="90">Старші за 90 днів</option>
          <option value="180">Старші за 180 днів</option><option value="365">Старші за 1 рік</option>
          <option value="0">Уся завершена історія до сьогодні</option>
        </select></label>
        <p>Статистика зберігається після очищення.</p>
        <div className="ko-actions ko-history-actions">
        <button type="button" disabled={busy || dirty} onClick={() => {
          if (!window.confirm('Безповоротно видалити персональні дані завершених і скасованих замовлень за вибраний період?')) return;
          void run(async () => {
            const data = await api({ action: 'clearHistory', days: retention });
            setSelected(null); setReceipt(null);
            await refresh(); historyDialog.current?.close(); setNotice('Очищено замовлень: ' + data.removed);
          });
        }}>Очистити історію</button>
        <button type="button" disabled={busy} onClick={() => historyDialog.current?.close()}>Закрити</button>
        </div>
      </dialog>
      <div hidden={mobile&&tab!==4}><div className="ko-actions">
        <button type="button" onClick={() => historyDialog.current?.showModal()}>Історія</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const data = await api(undefined, true);
          setStats(data.stats);
          statistics.current?.showModal();
        })}>Статистика продажів</button>
      </div>
      </div>
      <dialog ref={paymentDialog} className="ko-stats-dialog ko-payment-dialog" aria-label="Оплата замовлення" onClose={() => setPaymentId('')}>
        <h2>Оплата замовлення {paymentOrder && '№' + orderNumber(paymentOrder)}</h2>
        {error && <p className="ko-error" role="alert">{error}</p>}
        {paymentOrder && <PaymentActions key={paymentOrder.id + ':' + paymentOrder.revision} order={paymentOrder} busy={busy}
          save={(payment, advance) => {
            if (busy) return;
            void run(async () => {
              const { order } = await api({ action: 'payment', id: paymentOrder.id, revision: paymentOrder.revision, payment, advance }) as { order: Order };
              setOrders(previous => previous.map(item => item.id === order.id ? order : item));
              if (selected?.id === order.id) { setSelected(order); setBaseline(JSON.stringify(order)); }
              paymentDialog.current?.close();
            });
          }} />}
        <button type="button" disabled={busy} onClick={() => paymentDialog.current?.close()}>Закрити</button>
      </dialog>
      {receipt && <div className="ko-receipt ko-receipt-80">
        <h1>KVITKA.GARDEN</h1>
        <h2>Замовлення №{orderNumber(receipt)}</h2>
        <OrderSummary order={receipt} />
        <p>□ Букет підготовлено</p><p>□ Замовлення виконано</p>
      </div>}
    </>}
  </main>;
}
