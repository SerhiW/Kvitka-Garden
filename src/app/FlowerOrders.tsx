'use client';
import {catalogSample,samplePhoto} from './catalog-sample';

import { flushSync } from 'react-dom';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { stages, addressConfirmation, channels, customerTypes, deliveryAddressLimit, fields, payments, type Details, type Order } from './flower-order-fields';
import { balance, displayDate, money, orderNumber, OrderSummary, SalesStats, total, type Daily } from './OrderDashboard';
import Buyer from './app/Buyer';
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

function mailCode(raw:string){
  try{
    let url=new URL(raw.trim());
    for(let i=0;i<3;i++){
      if(url.protocol!=='https:')return '';
      if(url.searchParams.get('mode')==='signIn')return url.searchParams.get('oobCode')||'';
      url=new URL(url.searchParams.get('link')||'');
    }
  }catch{}
  return '';
}
function message(error: unknown) {
  return error instanceof Error ? error.message : 'Спробуйте ще раз.';
}

function kyivDate(offset: number) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const part = (key: string) => Number(parts.find(entry => entry.type === key)?.value);
  return new Date(Date.UTC(part('year'), part('month') - 1, part('day') + offset)).toISOString().slice(0, 10);
}

function useKyivDay(){
  const [today,setToday]=useState(()=>kyivDate(0));
  useEffect(()=>{
    const sync=()=>setToday(kyivDate(0));
    const timer=window.setInterval(sync,15000);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('focus',sync);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',sync);window.removeEventListener('focus',sync)};
  },[]);
  return today;
}
const phonePattern='(?=(?:[^0-9]*[0-9]){7})[+]?[0-9 \\(\\)\\-]{7,30}';
const paymentPurpose = 'За квіти для найдорожчих';
const contactStorageKey = 'kvitka-order-contact';
const customerDefaults: Details = { method: 'delivery', recipientType: 'self' };
const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

type ChangeDetail = (key: keyof Details, value: string) => void;

function changeFormDetail(details: Details, key: keyof Details, value: string): Details {
  const updated = { ...details, [key]: value };
  if(key==='address'&&value!==details.address){delete updated.addressExtra;delete updated.mapPin}
  if(key==='addressExtra'&&value!==details.addressExtra)delete updated.mapPin;
  if(key==='method'&&value==='pickup'){delete updated.deliveryFee;delete updated.mapPin;delete updated.addressToConfirm}
  if(key==='addressToConfirm'&&value==='yes')delete updated.mapPin;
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
  const today = useKyivDay();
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
          autoComplete="tel" required={phoneRequired} pattern={phonePattern} title="Введіть номер телефону, щонайменше 7 цифр" onChange={e => change('phone', e.target.value)} /></label>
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
              required={phoneRequired && confirmAddress} pattern={phonePattern} title="Введіть номер телефону, щонайменше 7 цифр"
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
              maxLength={deliveryAddressLimit} onChange={e => {if(details.mapPin)setShowPin(false);change('address', e.target.value)}} /></label>
            <p id={addressHint} className="ko-form-note">
              Населений пункт, вулиця, будинок. За потреби додайте квартиру, під’їзд і поверх.
            </p>
            <label className="ko-check"><input type="checkbox" checked={pin} onChange={e => {
              setShowPin(e.target.checked);
              if (!e.target.checked) change('mapPin', '');
            }} /> Позначити місце доставки на карті</label>
            {pin && <OrderMap key={details.mapPin?"marked":"empty"} value={details.mapPin || ''} change={url => change('mapPin', url)} />}
          </>}
        </fieldset>
      </> : <fieldset>
        <legend>Адреса самовивозу</legend>
        <p>с. Лисиничі, вул. Тракт Глинянський, 1Е.</p>
        <iframe className="ko-inline-map" title="Карта самовивозу Kvitka.garden" loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src="https://maps.google.com/maps?q=49.8432776,24.1081737&z=16&output=embed" />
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
        <label>Хвилини<select disabled={!hour} value={minute} onChange={e => change('time', hour && e.target.value ? hour + ':' + e.target.value : '')}>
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

  const [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({preventScroll:true});
    window.scrollTo(0, 0);
  }, [review, saved]);
  function goToStep(next: boolean) {
    moved.current = true;
    setCopyStatus('');
    setError('');
    setReview(next);
  }
  const showcasePrice = details.bouquet?.startsWith('Вітрина №')
    ? details.bouquet.match(/•\s*(\d+\s*грн)/)?.[1] : undefined;
  const paymentPanel = (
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
                <p>{details.recipientType === 'other'
                    ? <><strong>Повна передоплата</strong> — букет отримує інша людина.</>
                    : <><strong>200 грн</strong> — ви отримуєте букет самі.</>}</p>
              </div>
              {details.method === 'delivery' && <div>
                <h3>Доставка</h3>
                <p>Якщо потрібна доставка, перед оплатою уточніть, будь ласка, її вартість з нами в чаті.</p>
              </div>}
              <div>
                <h3>Вартість букета</h3>
                <p>{details.orderTotal ? <strong>{details.orderTotal} грн</strong> : showcasePrice ? <strong>{showcasePrice}</strong> : 'Вартість букета повідомимо в чаті.'}</p>
              </div>
              <div>
                {details.method==='delivery'&&details.deliveryFee&&<><p>Доставка · {details.deliveryFee} грн</p>{total(details)!==null&&<p><strong>Разом {money.format(total(details)!)}</strong></p>}</>}
                <h3>Призначення платежу</h3>
                <p>{paymentPurpose}</p>
              </div>
              <div>
                <h3>Підтвердження оплати</h3>
                <p>Після оплати надішліть скриншот підтвердження в чаті.</p>
              </div>
            </div>
          </section>
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blocked || saved) return;
    if(details.date&&details.date<kyivDate(0)){setError('Оберіть сьогоднішню або майбутню дату.');return}
    if (details.budgetMin && details.budgetMax && Number(details.budgetMin) > Number(details.budgetMax)) {
      setError('Бюджет «від» має бути меншим або дорівнювати бюджету «до».');
      return;
    }
    if (!review) { goToStep(true); return; }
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
        <h1 ref={heading} tabIndex={-1}>{review ? (details.method === 'delivery' ? 'Оплата та доставка' : 'Оплата') : 'Оформлення замовлення'}</h1>
        <p>Крок {review ? 2 : 1} із 2</p>
      </>}
    </header>
    {saved ? <section className="ko-order-success" role="status">
      <h1 ref={heading} tabIndex={-1}>Замовлення отримали.</h1>
      <p className="mt-3 text-[var(--order-muted)]">Усе вийшло! Ти сьогодні молодець.</p>
      <picture className="ko-order-success-art">
        <source media="(prefers-reduced-motion: reduce)" srcSet="/kvitka-thank-you.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kvitka-thank-you-wink.webp" alt="Дякуємо за замовлення! Kvitka.garden" width={560} height={719} />
      </picture>
      <details className="ko-order-form">
        <summary style={{cursor:'pointer'}}>Реквізити для оплати</summary>
        {paymentPanel}
      </details>
    </section> :
      <form onSubmit={submit} className="ko-panel ko-order-form">
        <fieldset disabled={busy || blocked}>
          {!review ? <>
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
          <OrderCardFields details={details} change={change} />
          </> : <>
            {paymentPanel}
          {details.method === 'delivery' && <section>
            <h2>Умови доставки</h2>
            <p><b>📍 м. Винники, с. Лисиничі, с. Підбірці та Тракт Глинянський</b><br />
              Від 1 000 грн — доставка безкоштовна.<br />
              До 1 000 грн — вартість доставки 200 грн.</p>
            <p><b>🚕 Інші райони Львова</b> — доставка службою таксі за її тарифами.</p>
            <p><b>🕒 Час доставки</b> у формі є орієнтовним. Доставка на конкретну годину можлива лише за попередньою домовленістю та за наявності такої можливості.</p>
          </section>}
          </>}
          <div className="ko-order-submit">
            {review && <button type="button" className="ko-text-button" onClick={() => goToStep(false)}>← Назад</button>}
            <button key={String(review)} className="ko-send-order" type="submit">{busy ? 'Зачекайте…' : review ? 'Відправити замовлення' : 'Далі'}</button>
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
    <section><h2>Вартість</h2><div className="ko-grid">
      <label>Букет, грн<input type="number" inputMode="decimal" step="0.01" min="0" max="99999999.99" value={details.orderTotal??''} onChange={e=>change('orderTotal',e.target.value)}/></label>
      {details.method==='delivery'&&<label>Доставка, грн<input type="number" inputMode="decimal" step="0.01" min="0" max="99999999.99" placeholder="0 для безкоштовної" value={details.deliveryFee??''} onChange={e=>change('deliveryFee',e.target.value)}/></label>}
    </div><p>{total(details)===null?'Загальна сума потребує уточнення':'Разом '+money.format(total(details)!)}</p></section>
  </>;
}

function BouquetPreview({photo,size}:{photo?:string;size:65|120}){
  const dialog=useRef<HTMLDialogElement>(null);
  if(!photo?.startsWith('data:image/jpeg;base64,'))return null;
  return <>
    <button type="button" aria-label="Збільшити фото букета" aria-haspopup="dialog"
      style={{padding:0,width:size,height:size,minHeight:0,borderRadius:12,overflow:'hidden',flexShrink:0,background:'#f5f3ea'}}
      onClick={()=>dialog.current?.showModal()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" src={photo} width={size} height={size} style={{width:'100%',height:'100%',objectFit:'cover'}} alt="Фото букета"/>
    </button>
    <dialog ref={dialog} aria-label="Фото букета" style={{margin:'auto',border:0,borderRadius:18,padding:10,maxWidth:'94vw',background:'#fffefa'}}
      onClick={e=>{e.stopPropagation();dialog.current?.close()}} onCancel={e=>e.stopPropagation()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" src={photo} alt="Букет" style={{width:'min(84vw,460px)',height:'auto',maxHeight:'72dvh',objectFit:'contain',borderRadius:12}}/>
      <button type="button" style={{width:'100%',marginTop:8}}>Закрити фото</button>
    </dialog>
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
  const completeAmount=total(details);
  const [dueDraft,setDueDraft]=useState<string|null>(null);
  const [dueError,setDueError]=useState('');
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
  const sample=useMemo(()=>catalogSample(details.bouquet),[details.bouquet]);
  const [resolved,setResolved]=useState<{id:string,url:string}>();
  useEffect(()=>{
    if(!sample||sample.photo)return;
    let active=true;
    void samplePhoto(sample).then(url=>{if(active&&url)setResolved({id:sample.id,url})});
    return ()=>{active=false};
  },[sample]);
  const preview=sample?.photo||(resolved&&resolved.id===sample?.id?resolved.url:undefined);
  return <dl className="ko-summary ko-detail-rows">
    {sample&&row('sample','Замовити схожий',<>
      <strong>{details.bouquet?.replace('Запит · Замовити схожий · ','')}</strong>
      <a href={sample.url} target="_blank" rel="noreferrer" style={{display:'block',marginTop:6}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview&&!details.bouquetPhoto&&<img src={preview} referrerPolicy="no-referrer" loading="lazy" alt={'Зразок №'+sample.id} width={120} height={140} style={{display:'block',objectFit:'cover',borderRadius:12,marginBottom:6}} onError={e=>{e.currentTarget.hidden=true;e.currentTarget.style.display='none'}}/>}
        Відкрити зразок №{sample.id} ↗
      </a>
    </>)}
    {!sample&&details.bouquet?.startsWith('Запит · ')&&row('request','Запит',details.bouquet.replace('Запит · ',''))}
    {details.bouquetPhoto&&row('photo','Фото букета',<BouquetPreview photo={details.bouquetPhoto} size={120}/>)}
    {Number.isFinite(placedAt(order))&&row('created','Замовлення створено',new Date(placedAt(order)).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}))}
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
      if(key==='date'&&value)shown=displayDate(value);
      return row(key, key==='date'?'Отримання букета':label, shown,
          <label><span className="ko-visually-hidden">{label}</span>
            {options ? <select value={value} onChange={event => change(key, event.target.value)}>
              <option value="">—</option>
              {Object.entries(options).map(([code, title]) => <option key={code} value={code}>{title}</option>)}
            </select> : ['card', 'comment', 'internalNote', 'wishes'].includes(key) ?
              <textarea rows={2} maxLength={limit} value={value} onChange={event => change(key, event.target.value)} /> :
              <input type={type} maxLength={limit} value={value} onChange={event => change(key, event.target.value)} />}
          </label>);
    })}
    {(['orderTotal','deliveryFee'] as const).filter(k=>k==='orderTotal'||details.method==='delivery').map(k=>
      row(k,k==='orderTotal'?'Букет':'Доставка',details[k]?details[k]+' грн':'Уточнити',
        <input aria-label={k==='orderTotal'?'Ціна букета, грн':'Вартість доставки, грн'} type="number" inputMode="decimal" min="0" max="99999999.99" step="0.01"
         placeholder={k==='deliveryFee'?'0 для безкоштовної':'Ціна'} value={details[k]??''} onChange={e=>change(k,e.target.value)}/>))}
    {row('total','Разом',completeAmount===null?'Потребує уточнення':money.format(completeAmount))}
    {row('due', 'До оплати', remaining === null ? 'Потребує уточнення' : money.format(remaining), order.payment !== 'paid' && (details.method!=='delivery'||!!details.deliveryFee) && <div>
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

type QuickBouquet={id:string;price:number;changed:number;photo:string;description?:string};
function QuickRemoval(){
 const [list,setList]=useState<QuickBouquet[]>(),[picked,pick]=useState<QuickBouquet[]>([]);
 const [busy,lock]=useState(false),[error,fail]=useState(''),[message,say]=useState('');
 const review=useRef<HTMLDialogElement>(null);
 async function load(){
  lock(true);fail('');say('');
  try{const res=await fetch('/api/showcase?admin=1',{cache:'no-store'});if(!res.ok)throw Error();const rows=await res.json();if(!Array.isArray(rows))throw Error();setList(rows.filter(item=>item.status==='В наявності'));pick([])}catch{fail('Не вдалося завантажити вітрину.')}
  finally{lock(false)}
 }
 useEffect(()=>{const t=setTimeout(()=>void load(),0);return()=>clearTimeout(t)},[]);
 const selected=new Set(picked.map(x=>x.id));
 const available=list?.filter(x=>!selected.has(x.id));
 function undo(id:string){pick(prev=>prev.filter(x=>x.id!==id));if(picked.length===1)review.current?.close()}
 async function commit(){
  if(busy||!picked.length)return;
  lock(true);fail('');const form=new FormData();form.set('action','removeAvailable');
  for(const item of picked){form.append('bouquet',item.id);form.append('version',String(item.changed))}
  try{
   const res=await fetch('/api/showcase',{method:'POST',headers:{'x-showcase':'1'},body:form});
   if(res.status===409){fail('Вітрина змінилася. Нічого не видалено. Оновіть список і перевірте вибір.');return}
   if(res.status===403){fail('Сеанс завершився. Увійдіть у кабінет повторно.');return}
   if(!res.ok||(await res.json()).removed!==picked.length)throw Error();
   setList(available);say('Видалено з вітрини · '+picked.length);pick([]);
   window.dispatchEvent(new Event('kvitka-stock-changed'));window.scrollTo(0,0);
  }catch{fail('Не вдалося підтвердити зміни. Оновіть список, щоб перевірити вітрину.')}
  finally{review.current?.close();lock(false)}
 }
 return <section className="kg-remove">
 <style>{`.kg-remove .qr-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px;margin:16px 0}.qr-grid article{position:relative;min-width:0}.qr-grid img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:15px;background:#eeeae0}.qr-grid strong{display:block;padding:6px 4px 0}.kg-remove .qr-x{position:absolute;right:7px;top:7px;width:48px;height:48px;padding:0;display:grid;place-items:center;color:#a42931;background:#fffafa;border-radius:50%;box-shadow:0 2px 8px #30121538;touch-action:manipulation}.kg-remove .qr-x:active{background:#f9d6d5}.qr-controls{position:sticky;bottom:0;background:#fffefa;box-shadow:0 -3px 18px #443a2914;border-radius:16px 16px 0 0;padding:12px 10px calc(12px + env(safe-area-inset-bottom));display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;z-index:2}.kg-remove button{min-height:44px}.kg-remove .qr-light{background:#f1eee6;color:#354b34}.kg-remove .qr-red{background:#aa3540;color:white;flex:1}.kg-remove dialog{position:fixed;inset:0;margin:auto;padding:18px;border-radius:20px;width:min(94vw,460px);max-height:88dvh;overflow:auto;color:#263b2a;background:white;border:0}.kg-remove dialog::backdrop{background:#1c251e80}.kg-remove .qr-row{display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid #eee}.qr-row img{width:54px;height:62px;border-radius:8px;object-fit:cover}.kg-remove .qr-row button{margin-left:auto;font-size:14px}.kg-remove .qr-controls button{font-size:15px;padding:10px 12px}@media(min-width:610px){.kg-remove .qr-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}`}</style>
 <h2>Швидке видалення букетів з вітрини</h2>
 <p>Натисніть × на потрібних букетах. Покупці бачитимуть їх до підтвердження.</p>
 {message&&<p role="status">{message}</p>}
 {error&&<div role="alert"><p>{error}</p><button disabled={busy} onClick={()=>void load()}>Оновити список</button></div>}
 {!list&&!error&&<p>Завантажуємо букети…</p>}
 {available?.length===0&&<p>{picked.length?'Вибрано всі наявні букети.':'На вітрині немає доступних букетів.'}</p>}
 <div className="qr-grid">{available?.map((item,i)=><article key={item.id}>
 <img src={item.photo} decoding="async" loading={i<4?'eager':'lazy'} alt={item.description||'Букет '+(i+1)}/>
 <button type="button" className="qr-x" disabled={busy||!!error} aria-label={'Прибрати букет '+(i+1)+' за '+item.price+' грн'} onClick={()=>{say('');pick(prev=>prev.some(p=>p.id===item.id)?prev:[...prev,item])}}><svg aria-hidden="true" width="27" height="27" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></svg></button>
 <strong>{money.format(item.price)}</strong></article>)}</div>
 {!!picked.length&&<div className="qr-controls"><button className="qr-light" disabled={busy} onClick={()=>undo(picked[picked.length-1].id)}>↶ Повернути</button><button className="qr-red" disabled={busy||!!error} onClick={()=>review.current?.showModal()}>Видалити остаточно · {picked.length}</button></div>}
 <dialog ref={review} aria-label="Підтвердження видалення" onCancel={e=>{if(busy)e.preventDefault()}}>
 <h2>Видалити з вітрини?</h2><p>Кількість букетів — {picked.length}. Після підтвердження відновити їх у кабінеті не вдасться.</p>
 {picked.map(item=><div key={item.id} className="qr-row"><img src={item.photo} alt="Вибраний букет"/><strong>{money.format(item.price)}</strong><button className="qr-light" disabled={busy} onClick={()=>undo(item.id)}>Повернути</button></div>)}
 <div className="qr-controls"><button className="qr-light" disabled={busy} onClick={()=>review.current?.close()}>Назад</button><button className="qr-red" disabled={busy||!picked.length} onClick={()=>void commit()}>{busy?'Зберігаємо…':'Видалити · '+picked.length}</button></div></dialog>
 </section>
}

const placedDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'});
const placedTime = new Intl.DateTimeFormat('uk-UA',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function placedAt(order:Order & {submitted_at?:string}){
  return Date.parse(order.submitted_at || order.created_at || '');
}

export function StaffOrders({inventory}:{inventory?:ReactNode}) {
  const mobile=Boolean(inventory);
  const [tab,chooseTab]=useState(0);
  const stockPanel=useRef<HTMLDivElement>(null);
  const [cameraReady,readyCamera]=useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [report,setReport]=useState<{views:number;orders:number;sold:number;averageHours:number|null}|null>(null);
  const [stats, setStats] = useState<Daily[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [mailMode,mailStep]=useState<'key'|'request'|'verify'>('key');
  const [ownerEmail,setOwnerEmail]=useState('');
  const [mailLink,setMailLink]=useState('');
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
  const today = useKyivDay();
  const byCreation = mobile && tab===6;
  const [chosenDay,chooseDay]=useState('');
  const day=chosenDay||today;
  const incoming=useMemo(()=>byCreation ? orders.filter(order=>{
    const stamp=placedAt(order);
    return order.stage!=='draft' && Number.isFinite(stamp) && placedDate.format(stamp)===day;
  }).sort((a,b)=>placedAt(b)-placedAt(a)) : [],[byCreation,orders,day]);
  const snapshot = JSON.stringify(selected);
  const dirty = Boolean(selected && snapshot !== baseline);
  const lastDay=useRef(today);
  useEffect(()=>{
    const old=lastDay.current;
    if(old===today)return;
    lastDay.current=today;
    setFilter(prev=>prev.length===1&&prev[0]===old?[today]:prev);
  },[today]);
  const syncedAt = useRef(0);
  const booked = useMemo(()=>orders.filter(order => order.stage !== 'draft' && order.stage !== 'cancelled'),[orders]);
  const shown = useMemo(()=>orders.filter(order => order.id === selected?.id ||
    (order.details.date ? filter.includes(order.details.date) : undated))
    .sort((a, b) => (a.details.date ?? '').localeCompare(b.details.date ?? '') ||
      (a.details.time || '99:99').localeCompare(b.details.time || '99:99')),[orders,filter,undated,selected?.id]);

  const alerts=orders.filter((o:Order & {notification?:string})=>o.notification && o.notification!=='sent');
  useEffect(()=>{
    if(!authenticated||busy)return;
    const url=new URL(window.location.href),id=url.searchParams.get('order'),action=url.searchParams.get('do');
    if(!id||!action)return;
    const task=window.setTimeout(()=>{
    window.history.replaceState(null,'',url.pathname);
    const o=orders.find(row=>row.id===id);
    if(!o||o.stage==='cancelled'||o.stage==='draft'){setError('Це замовлення недоступне.');return}
    if(action==='details'){setSelected(o);setBaseline(JSON.stringify(o));detailsDialog.current?.showModal();return}
    if(action==='payment'){setPaymentId(o.id);paymentDialog.current?.showModal();return}
    if(action!=='complete'&&action!=='confirm')return;
    if(o.stage==='completed'||(action==='confirm'&&o.stage==='confirmed')){setNotice('Цю дію вже виконано.');return}
    if(!window.confirm([action==='confirm'?'Підтвердити замовлення':'Завершити замовлення','№'+orderNumber(o),o.details.name,o.details.date,o.details.time,payments[o.payment]].filter(Boolean).join(' · ')+'?'))return;
    void run(async()=>{await api({action,id,revision:o.revision});await refresh();setNotice('Замовлення №'+orderNumber(o)+(action==='confirm'?' підтверджено.':' виконано.'))});
    },0);
    return ()=>window.clearTimeout(task);
  },[authenticated,busy,orders]);
  useEffect(()=>{
    const panel=stockPanel.current;
    if(!mobile||!authenticated||!panel)return;
    const sync=()=>readyCamera(Boolean(panel.querySelector('[data-new-camera]')));
    const observer=new MutationObserver(sync);
    observer.observe(panel,{childList:true,subtree:true});sync();
    return ()=>observer.disconnect();
  },[authenticated,mobile]);
  useEffect(()=>{
    if(!mobile)return;
    function restore(){
      const section=location.hash;
      chooseTab(section==='#orders'?1:section==='#stock'?3:section==='#shop'?4:section==='#remove'?5:section==='#received'?6:0);
      setNotice('');setError('');
    }
    restore();window.addEventListener('popstate',restore);
    return ()=>window.removeEventListener('popstate',restore);
  },[mobile]);
  function changeSection(i:number){
    if(i===0&&history.state?.kvitkaFromHome){history.back();return}
    const hash=i===1?'#orders':i===3?'#stock':i===4?'#shop':i===5?'#remove':i===6?'#received':'';
    if(location.hash!==hash){
      const path=location.pathname+location.search+hash;
      if(i&&tab===0)history.pushState({kvitkaFromHome:true},'',path);
      else history.replaceState({kvitkaFromHome:!!i&&!!history.state?.kvitkaFromHome},'',path);
    }
    chooseTab(i);
  }
  function navigate(i:number){
    if(i===6)chooseDay('');
    changeSection(i);setNotice('');setError('');window.scrollTo(0,0);
    if((i===1||i===6)&&!busy&&!dirty&&Date.now()-syncedAt.current>5000)void run(refresh);
  }
  function quickAddBouquet(){
    const capture=stockPanel.current?.querySelector<HTMLButtonElement>('[data-new-camera]');
    flushSync(()=>navigate(3));
    if(capture){capture.scrollIntoView({block:'center'});capture.click()}
  }
  async function refresh() {
    const data = await api();
    syncedAt.current=Date.now();setOrders(data.orders);
    setStats(data.stats);
    setAuthenticated(true);
  }

  useEffect(() => {
    if(mailCode(window.location.href)){
      const link=window.location.href;queueMicrotask(()=>{setMailLink(link);mailStep('verify')});
      window.history.replaceState(null,'',window.location.pathname);
    }else if(window.location.search==='?recover=1')queueMicrotask(()=>mailStep('request'));
    const key = new URLSearchParams(window.location.hash.slice(1)).get('access');
    if (key !== null) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const session = key ? api({ action: 'login', password: key }) : Promise.resolve();
    session.then(() => fetch(endpoint, { cache: 'no-store' })).then(async response => {
      if (response.status === 401) return;
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      syncedAt.current=Date.now();setOrders(data.orders);
      setStats(data.stats);
      setAuthenticated(true);
    }).catch(reason => setError(message(reason))).finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    try {
      const draft = sessionStorage.getItem(entryDraft);
      if (draft){const saved=JSON.parse(draft) as Entry; queueMicrotask(()=>setEntry(current=>current??saved));}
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
    if([draft.details.phone,draft.details.recipientPhone].some(p=>p&&!new RegExp('^'+phonePattern+'$').test(p))){
      setError('Перевірте телефон. Потрібно щонайменше 7 цифр.');setSaveFailed(true);return;
    }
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
    if (action==='cancel'&&!window.confirm('Скасувати замовлення? Активний резерв повернеться на вітрину.'))return;
    if (action === 'delete' && !window.confirm('Видалити це замовлення назавжди? Його буде вилучено зі статистики, а наступні номери зменшаться на один.')) return;
    void run(async () => {
      await api({ action, id: order.id, revision: order.revision });
      if(action!=='confirm'&&order.details.bouquet?.startsWith('Вітрина №'))window.dispatchEvent(new Event('kvitka-stock-changed'));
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
      if(mobile)changeSection(1);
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

  const preview=mobile&&authenticated&&tab===4;
  return <>{preview&&<><button type="button" style={{display:'block',padding:'calc(12px + env(safe-area-inset-top)) 16px 12px',color:'#354b34',minHeight:44}} onClick={()=>navigate(0)}>← На головну</button><Buyer/></>}
  <main style={preview?{display:'none'}:undefined} className={mobile?'ko ko-admin kg-app':'ko ko-admin'}>

    {mobile?<header className="kg-brand"><h1>Kvitka.garden</h1><small>Кабінет флориста</small></header>:<><h1>Kvitka.garden</h1><p>Управління замовленнями</p></>}
    {error && <p className="ko-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!authenticated ? <form className="ko-panel" onSubmit={event => {
      event.preventDefault();
      const remember=new FormData(event.currentTarget).has('remember');
      void run(async()=>{
        if(mailMode==='request'){
          await api({action:'ownerMail',email:ownerEmail});mailStep('verify');
          setNotice('Якщо адресу вказано правильно, лист надійде на пошту власника. Перевірте також спам.');return;
        }
        if(mailMode==='verify'){
          const code=mailCode(mailLink);
          if(!code)throw Error('Вставте повне посилання з листа.');
          await api({action:'ownerLogin',email:ownerEmail,code,remember});
        }else await api({action:'login',password,remember});
        setPassword('');setOwnerEmail('');setMailLink('');mailStep('key');await refresh();
      });
    }}>
      {mailMode==='key'?<label>Ключ доступу<input type="password" autoComplete="current-password" value={password}
        required onChange={event => setPassword(event.target.value)} /></label>:<>
      <h2>Вхід через пошту</h2>
      <label>Пошта власника<input type="email" autoComplete="email" required value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)}/></label>
      {mailMode==='verify'&&<>{mailCode(mailLink)?<p>Посилання отримано. Підтвердьте вхід.</p>:<p>Відкрийте посилання з листа або скопіюйте його сюди для входу на цьому пристрої.</p>}
      <label>Посилання з листа<input type="password" autoComplete="off" required value={mailLink} onChange={e=>setMailLink(e.target.value)}/></label></>}
      </>}
      {mailMode!=='request'&&<><label className="ko-check" style={{margin:'14px 0'}}><input type="checkbox" name="remember"/>Запам’ятати мене на цьому пристрої</label><p style={{fontSize:13,marginBottom:14}}>Лише для особистих пристроїв. Вхід діє до 180 днів без відкриття замовлень.</p></>}
      <button disabled={busy}>{mailMode==='request'?'Надіслати посилання':'Увійти'}</button>
      <button type="button" disabled={busy} style={{background:'transparent',color:'#415425',textDecoration:'underline'}} onClick={()=>{setError('');setNotice('');setPassword('');setMailLink('');mailStep(mailMode==='key'?'request':'key')}}>{mailMode==='key'?'Забули ключ доступу?':'Вхід за ключем'}</button>
      {mailMode==='verify'&&<button type="button" disabled={busy} style={{background:'transparent',color:'#415425'}} onClick={()=>{setNotice('');setError('');setMailLink('');mailStep('request')}}>Запросити новий лист</button>}
    </form> : <>
      {(!mobile||tab===1)&&alerts.length>0&&<section className="ko-panel" role="status"><h2>Telegram · немає підтвердження надсилання</h2>
        {alerts.map((o:Order & {notification?:string})=><div key={o.id} className="ko-actions">
          <span>№{orderNumber(o)} · {o.notification==='pending'?'Очікуємо відповідь':'Помилка надсилання'}</span>
          <button type="button" disabled={busy||dirty} onClick={()=>{if(window.confirm('Надіслати ще раз? Якщо повідомлення вже надійшло, з’явиться дублікат.'))void run(async()=>{await api({action:'retryTelegram',id:o.id});await refresh()})}}>Повторити</button>
        </div>)}</section>}
      {mobile&&<>
        {tab!==0&&<button className="kg-back" onClick={()=>navigate(0)}>← На головну</button>}
        {tab===0&&<nav aria-label="Ресурси Kvitka" className="kg-hub">
          <button className="kg-shoot" disabled={!cameraReady} onClick={quickAddBouquet}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 3-3 6 6M19 2v6m-3-3h6"/><circle cx="9" cy="8.5" r="1.5"/></svg>Додати букет
          </button>
          <div className="kg-list kg-mainlinks">
            <button onClick={()=>navigate(1)}>Календар і замовлення<span>›</span></button>
            <button onClick={()=>navigate(3)}>Керування вітриною<span>›</span></button>
            <a href="/app/work">Робочий календар<span>›</span></a>
          </div>
          <div className="kg-list">
            {[
              {title:'Нове замовлення', label:'Скопіювати посилання на форму', open:startOrder, disabled:busy||dirty, url:()=>location.origin+'/order'},
              {title:'Вітрина покупця', label:'Скопіювати посилання на вітрину покупця', open:()=>navigate(4), disabled:false, url:()=>'https://www.kvitka.lviv.ua/bukety-v-naiavnosti'}
            ].map(item=>(
              <div className="kg-copy" key={item.title}>
                <button type="button" disabled={item.disabled} onClick={item.open}
                  style={{background:'transparent',color:'inherit',font:'inherit',textAlign:'left',flex:1,padding:0,minHeight:48}}>{item.title}</button>
                <button type="button" aria-label={item.label} onClick={()=>void run(async()=>{
                  await navigator.clipboard.writeText(item.url());
                  setNotice('Посилання скопійовано.');
                })}>Копіювати</button>
              </div>
            ))}

          </div>
          <div className="kg-list">
            <button type="button" onClick={()=>navigate(6)} style={{minHeight:60}}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/></svg>
              <strong style={{flex:1,textAlign:'left'}}>Замовлення за сьогодні</strong><span aria-hidden="true">›</span>
            </button>
          </div>
          <button type="button" onClick={()=>navigate(5)} style={{display:'flex',alignItems:'center',textAlign:'left',gap:12,background:'#fce9e7',color:'#902e37',border:'1px solid #f0c9c6',borderRadius:17,padding:'16px',minHeight:62,fontSize:16,fontWeight:600}}><svg width="22" height="22" style={{flexShrink:0}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></svg>Швидке видалення букетів з вітрини<span style={{marginLeft:'auto'}}>›</span></button>
          <button className="kg-exit" onClick={()=>void run(async()=>{await api({action:'logout'});window.location.replace('/app')})}>Вийти з кабінету</button>
        </nav>}
        {tab===5&&<QuickRemoval/>}
        <div ref={stockPanel} data-inventory-panel hidden={tab!==3} className="kg-stock">{inventory}</div>
      </>}
      <div hidden={mobile&&tab!==1}><div className="ko-admin-create">
        <div className="ko-actions">
        <button type="button" aria-haspopup="dialog" disabled={busy || dirty} onClick={startOrder}>Нове замовлення</button>
          <button type="button" disabled={busy || dirty} onClick={() => void run(refresh)}>Оновити</button>
          {!mobile&&<button disabled={busy||dirty} onClick={()=>void run(async()=>{await api({action:'logout'});window.location.reload()})}>Вийти</button>}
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
      <div hidden={mobile&&tab!==1&&!byCreation}>
      {byCreation?<section className="ko-panel">
        <h2>Замовлення за датою створення</h2>
        <style>{`
          .kg-created-date{min-width:0;grid-template-columns:minmax(0,1fr);text-align:center}
          .kg-date-frame{position:relative;display:grid;place-items:center;min-width:0;overflow:hidden;min-height:46px;box-sizing:border-box;border:1px solid #bcb4a6;border-radius:.5rem;background:white}
          .kg-date-frame:focus-within{outline:2px solid #415425;outline-offset:2px}
          .kg-date-frame input[type=date]{display:block;box-sizing:border-box;width:100%;min-width:0;max-width:100%;height:100%;min-height:44px;padding:0;margin:0;border:0;text-align:center;font-size:16px}
          .kg-date-value{display:none}
          @supports (-webkit-touch-callout:none){
            .kg-date-frame input[type=date]{position:absolute;inset:0;opacity:0}
            .kg-date-value{display:block;pointer-events:none;text-align:center;font-size:16px}
          }
        `}</style>
        <label className="kg-created-date">Дата створення
          <span className="kg-date-frame">
            <span className="kg-date-value" aria-hidden="true">{displayDate(day)}</span>
            <input aria-label="Дата створення" type="date" max={today} value={day}
              onChange={e=>{const value=e.currentTarget.value;if(!value||value<=today)chooseDay(value===today?'':value)}}/>
          </span>
        </label>
        <div className="ko-actions" style={{margin:'12px 0 0'}}>
          <button type="button" disabled={day===today} style={{flex:1}} onClick={()=>chooseDay('')}>Сьогодні</button>
          <button type="button" disabled={busy||dirty} style={{flex:1}} onClick={()=>void run(refresh)}>{busy?'Оновлюємо…':'Оновити'}</button>
        </div>
      </section>:<section className="ko-panel">
        <h2>Календар замовлень</h2>
        <Calendar key={today.slice(0,7)} selected={filter} select={setFilter} orders={booked} today={today} />
        {orders.some(order => !order.details.date) && <label className="ko-check">
          <input type="checkbox" checked={undated} onChange={event => setUndated(event.target.checked)} /> Показати замовлення без дати
        </label>}
      </section>}
      <section className="ko-dated-orders" style={{margin:'1.5rem 0'}}>
        {byCreation?<div aria-live="polite">
          <h2>{day===today?'Сьогодні':displayDate(day)} · {incoming.length}</h2>
          {!busy&&!incoming.length&&<p>Цього дня замовлень не надходило.</p>}
        </div>:<>
        <h2>{filter.length === 1 ? 'Замовлення на ' + displayDate(filter[0]) : 'Замовлення за вибраними датами'} · {shown.length}</h2>
        {shown.length === 0 && <p>{filter.length ? 'Замовлень немає.' : 'Виберіть дати в календарі.'}</p>}
        </>}
        <ul className="ko-order-cards" style={{gap:'1.1rem',gridTemplateColumns:'minmax(0,1fr)',listStyle:'none',padding:0}}>
          {(byCreation?incoming:shown).map(order => {
            const d = order.details;
            const other = d.recipientType === 'other';
            const phone = other ? d.recipientPhone : d.phone;
            return <li key={order.id} style={{background:'#fff',border:'1px solid #c9cabe',borderRadius:16,padding:'clamp(14px,3vw,20px)',boxShadow:'0 3px 8px #263b2a0e',overflowWrap:'anywhere'}}>
            <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:'4px 12px',marginBottom:10,paddingBottom:9,borderBottom:'1px solid #e6e7df',fontVariantNumeric:'tabular-nums'}}>
              <BouquetPreview photo={d.bouquetPhoto} size={65}/>
              {byCreation&&<div style={{flex:'1 1 145px',width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',marginBottom:6}}>
                <strong style={{fontSize:'1.14rem'}}>Створено о {placedTime.format(placedAt(order))}</strong>
                <span style={{fontSize:13,borderRadius:16,padding:'4px 10px',background:order.stage==='cancelled'?'#fce9e7':order.stage==='new'?'#fff0cf':'#edf1e7'}}>{stages[order.stage]}</span>
              </div>}
              {byCreation?<span style={{fontSize:14}}>{d.method==='delivery'?'Доставка':'Самовивіз'} · {d.date?displayDate(d.date):'Без дати'}{d.time?' · '+d.time:''}</span>:<>
              <strong style={{fontSize:'1.23rem'}}>{d.time || 'Без часу'}</strong>
              <span style={{fontSize:14,color:'#61695d'}}>{d.date ? displayDate(d.date) : 'Без дати'}</span>
              </>}
              <strong style={{marginLeft:'auto'}}>№{orderNumber(order)}</strong>
            </div>
            <p>{!byCreation&&order.stage==='confirmed'&&'✓ Підтверджено · '}{order.details.name || 'Без імені'}{!byCreation&&(order.details.method === 'delivery' ? ' · Доставка' : ' · Самовивіз')}
              {total(order.details) !== null && ' · ' + money.format(total(order.details)!)}</p>
            {d.method === 'delivery' && order.stage !== 'completed' && order.stage !== 'cancelled' && order.stage !== 'draft' && <div style={{marginBottom:10}}>
              <p>{d.addressToConfirm === 'yes' ? addressConfirmation : [d.address, d.addressExtra].filter(Boolean).join(', ') || 'Адресу не вказано'}</p>
              <p>{(other ? d.recipient : d.name) || 'Отримувач'}{phone && <> · <a href={'tel:' + phone.replace(/[^+0-9]/g, '')}>{phone}</a></>}</p>
                {d.mapPin?.startsWith('https://') && <a href={d.mapPin} target="_blank" rel="noopener noreferrer">На карті</a>}
            </div>}
            <div className="ko-actions" style={{marginBottom:0}}>
              <button type="button" aria-haspopup="dialog" disabled={busy || dirty} onClick={() => open(order)}>Деталі</button>
              <button type="button" onClick={() => setReceipt({ ...order })}>Друк</button>
              <button type="button" className={'ko-payment-' + order.payment}
                disabled={busy || dirty} onClick={() => { setPaymentId(order.id); paymentDialog.current?.showModal(); }}>{payments[order.payment]}</button>
              <button type="button" disabled={busy || dirty} onClick={() => changeOrder(order, 'delete')}>Видалити</button>
            </div>

          </li>;})}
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
              <OrderDetailRows key={selected.id} order={selected} classify={edit} editing={editingDetails} change={(key, value) => edit({ details: changeFormDetail(selected.details,key,value) })} />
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
        <section className="ko-panel"><h3>Вітрина · за весь час</h3>
        {report?<><div className="ko-dashboard-grid">
          <div>Перегляди<strong>{report.views}</strong></div>
          <div>Замовлення з вітрини<strong>{report.orders}</strong></div>
          <div>Конверсія<strong>{report.views?(100*report.orders/report.views).toLocaleString('uk-UA',{maximumFractionDigits:2})+' %':'—'}</strong></div>
          <div>Продані букети<strong>{report.sold}</strong></div>
          <div>Середній вік на момент продажу<strong>{report.averageHours===null?'—':report.averageHours>=24?(report.averageHours/24).toFixed(1)+' дн.':report.averageHours.toFixed(1)+' год'}</strong></div>
        </div><small>Конверсія — частка замовлень від переглядів. Вік рахуємо від додавання, включно з резервом. Продажі включають ручні та автоматичні позначки «Продано».</small></>:<p>Дані вітрини тимчасово недоступні.</p>}</section>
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
      <div hidden={mobile&&tab!==1}><div className="ko-actions">
        <button type="button" onClick={() => historyDialog.current?.showModal()}>Історія</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const data = await api(undefined, true);
          setStats(data.stats);setReport(data.showcase??null);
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
  </main></>;
}
