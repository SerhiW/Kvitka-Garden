import {catalogSample,samplePhoto} from '../../catalog-sample';
import { direct } from './direct';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { channels, customerTypes, fields, payments, stages, type Details, type Order } from '../../flower-order-fields';
import { reserveOwnerMail, bouquetReports, StockConflict, lookupOrder, notificationState, firestoreClearHistory, firestoreCreate, firestoreDraft, firestoreOrders, firestoreStats, firestoreUpdate, withFirestoreIdentity } from './firestore';

const useFirestore = process.env.KVITKA_ORDER_STORAGE === 'firestore';

const cookieName = '__Host-kvitka-admin';
const ttl = 8 * 60 * 60;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sign(expiry: string, secret: string) {
  return createHmac('sha256', secret).update('kvitka-admin:' + expiry).digest('hex');
}

function issueSession(response:NextResponse,secret:string,remember:boolean){
  const maxAge=remember?180*86400:ttl;
  const expiry=String(Date.now()+maxAge*1000);
  const marker=remember?'.'+sign('trusted:'+expiry,secret):'';
  response.cookies.set(cookieName,expiry+'.'+sign(expiry,secret)+marker,{
    maxAge,path:'/',secure:true,httpOnly:true,sameSite:'strict',
  });
  return response;
}

function isAdmin(request: Request) {
  const secret = process.env.KVITKA_ADMIN_SECRET;
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(value => value.startsWith(cookieName + '='));
  const [expiry, signature] = cookie?.slice(cookieName.length + 1).split('.') ?? [];
  return Boolean(secret && secret.length >= 32 && expiry && signature &&
    Number(expiry) > Date.now() && safeEqual(signature, sign(expiry, secret)));
}

async function database<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const origin = process.env.KVITKA_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.KVITKA_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!origin || !key) throw new Error('Storage unavailable');
  const response = await fetch(new URL('/rest/v1/' + path, origin), {
    method, cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: {
      apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Storage status ' + response.status);
  return response.status === 204 ? null as T : response.json();
}

async function activeOrders() {
  const orders: Order[] = [];
  while (true) {
    const page = await database<Order[]>(
      'flower_orders?archived=eq.false&order=created_at.desc,id.desc&limit=100&offset=' + orders.length,
    );
    orders.push(...page);
    if (page.length < 100) return orders;
  }
}

function cleanDetails(input: unknown): Details {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const details: Details = {};
  for (const [key, , , limit] of fields) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) details[key] = value.trim().slice(0, limit);
  }
  for (const key of ['budgetMin', 'budgetMax'] as const) {
    const value = details[key];
    if (value && !/^\d{1,8}$/.test(value)) delete details[key];
  }
  for (const key of ['orderTotal', 'deliveryFee'] as const) {
    const value = details[key];
    if (!value) continue;
    const amount = value.replace(',', '.');
    if (/^\d{1,8}(?:\.\d{1,2})?$/.test(amount)) details[key] = amount;
    else delete details[key];
  }
  if (details.bouquetPhoto && !/^data:image\/jpeg;base64,[\w+/]+={0,2}$/.test(details.bouquetPhoto)) {
    delete details.bouquetPhoto;
  }
  if (details.method !== 'pickup' && details.method !== 'delivery') delete details.method;
  if (details.recipientType !== 'self' && details.recipientType !== 'other') delete details.recipientType;
  if (details.method !== 'delivery' || details.addressToConfirm !== 'yes') delete details.addressToConfirm;
  if (details.consent !== 'yes') delete details.consent;
  if (details.cardChoice !== 'yes' && details.cardChoice !== 'no') delete details.cardChoice;
  if (details.cardChoice === 'no') delete details.card;
  if (details.method === 'pickup') {
    delete details.deliveryFee;
    delete details.recipientType;
  }
  if (details.method === 'pickup' || details.addressToConfirm === 'yes') {
    delete details.address;
    delete details.addressExtra;
    delete details.mapPin;
  }
  if (details.recipientType === 'self' || details.method === 'pickup') {
    delete details.recipient;
    delete details.recipientPhone;
  }
  if (details.mapPin) {
    try {
      if (new URL(details.mapPin).protocol !== 'https:') delete details.mapPin;
    } catch {
      delete details.mapPin;
    }
  }
  if (details.date) {
    const parsed = new Date(details.date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(details.date) || Number.isNaN(parsed.valueOf()) ||
      parsed.toISOString().slice(0, 10) !== details.date) delete details.date;
  }
  if (details.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(details.time)) delete details.time;
  return details;
}

function validPhone(phone?: string) {
  return Boolean(phone && /^\+?[\d ()-]{7,30}$/.test(phone) && phone.replace(/\D/g, '').length >= 7);
}

function valid(details: Details) {
  return Boolean(details.method && validPhone(details.phone) &&
    (details.addressToConfirm !== 'yes' || details.recipientType !== 'other' || validPhone(details.recipientPhone)));
}

function option<T extends Record<string, string>>(value: unknown, options: T, fallback: keyof T): keyof T {
  return typeof value === 'string' && Object.hasOwn(options, value) ? value as keyof T : fallback;
}

function badRequest() {
  return json({ error: 'Перевірте введені дані.' }, 400);
}

async function dailyStats() {
  const rows: unknown[] = [];
  while (true) {
    const page = await database<unknown[]>('flower_order_daily?order=day,hour,stage,channel,customer_type,method&limit=500&offset=' + rows.length);
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}

export async function GET(request: Request) {
  if(new URL(request.url).searchParams.get('hook')==='instagram')return withFirestoreIdentity(request,()=>direct(request));
  return withFirestoreIdentity(request, () => getOrders(request));
}

async function getOrders(request: Request) {
  try {
    if (!isAdmin(request)) return json({ error: 'Увійдіть у кабінет.' }, 401);
    if (new URL(request.url).searchParams.get('telegramStatus') === '1') {
      const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
      if (!token) return json({ configured: false });
      try {
        const call = async (method: string, data: Record<string, string | number>) => {
          const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data), signal: AbortSignal.timeout(4000), cache: 'no-store',
          });
          if (!r.ok) return { failed: r.status };
          return (await r.json()).result;
        };
        const me = await call('getMe', {});
        if (me.failed) return json({ step: 'getMe', status: me.failed });
        const group = await call('getChat', { chat_id: orderChat });
        if (group.failed) return json({ step: 'getChat', status: group.failed, bot: me.username });
        const member = await call('getChatMember', { chat_id: orderChat, user_id: me.id });
        return json({ configured: true, bot: me.username, group: group.title, membership: member.status, status: member.failed });
      } catch { return json({ configured: true, reachable: false }); }
    }
    if (new URL(request.url).searchParams.get('stats') === '1') {
      const [stats,showcase]=await Promise.all([useFirestore?firestoreStats():dailyStats(),
        useFirestore?bouquetReports().catch(()=>null):null]);
      return json({stats,showcase});
    }
    const [orders, stats] = await Promise.all([
      useFirestore ? firestoreOrders() : activeOrders(),
      useFirestore ? [] : dailyStats(),
    ]);
    const response=json({orders,stats});
    const secret=process.env.KVITKA_ADMIN_SECRET;
    const cookie=request.headers.get('cookie')?.split(/;\s*/).find(v=>v.startsWith(cookieName+'='));
    const [expiry,,proof]=cookie?.slice(cookieName.length+1).split('.')??[];
    if(secret && expiry && proof && safeEqual(proof,sign('trusted:'+expiry,secret)))return issueSession(response,secret,true);
    return response;
  } catch {
    return json({ error: 'Сховище замовлень тимчасово недоступне.' }, 503);
  }
}

const orderChat = '-1004367358950';

async function notifyTelegram(order: Order & {submitted_at?:string}) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chat = orderChat;
  let outcome='sent';
  try {
    if(!token)throw Error('missing configuration');
    const d = order.details;
    const number = order.order_number?.toString().padStart(4, '0');
    const header = number ? '🌷 Замовлення №' + number : '🌷 Замовлення';
    const sample=catalogSample(d.bouquet);
    const showcase = /^\s*Вітрина\s*№/i.test(d.bouquet || '');
    const price = d.orderTotal || (showcase ? d.bouquet?.match(/•\s*([\d ]+(?:[.,]\d+)?)\s*грн/i)?.[1]?.trim() : undefined);
    const delivery = d.method === 'delivery';
    const cost = (v: string) => Math.round(Number(v.replace(',', '.')) * 100);
    const sum = d.orderTotal && (!delivery || d.deliveryFee) ? cost(d.orderTotal) + cost(d.deliveryFee || '0') : null;
    const lines = [
      order.created_at && 'Створено: ' + new Date(order.submitted_at||order.created_at).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' }),
      [stages[order.stage], channels[order.channel], customerTypes[order.customer_type]].join(' · '),
      '👤 Замовник: ' + [d.name, d.phone].filter(Boolean).join(' · '),
      [delivery ? '🚕 Доставка' : 'Самовивіз', d.date?.split('-').reverse().join('.'), d.time].filter(Boolean).join(' · '),
      d.recipientType === 'other' ? 'Отримувач: ' + [d.recipient, d.recipientPhone].filter(Boolean).join(' · ') : d.recipientType === 'self' && 'Отримує замовник',
      delivery && d.addressToConfirm === 'yes' && 'Уточнити адресу в отримувача',
      delivery && [d.address, d.addressExtra].filter(Boolean).join(', '), delivery && d.mapPin,
      !showcase && d.bouquet && '💐 Букет: ' + d.bouquet,
      sample && '🔗 Зразок №'+sample.id+' '+sample.url,
      d.wishes && 'Побажання: ' + d.wishes,
      d.budgetMin && 'Бюджет від ' + d.budgetMin + ' грн', d.budgetMax && 'Бюджет до ' + d.budgetMax + ' грн',
      d.cardChoice === 'no' ? 'Без листівки' : (d.cardChoice === 'yes' || d.card) && '💌 Листівка: ' + (d.card || 'так'),
      d.comment && 'Коментар: ' + d.comment,
      '💳 ' + payments[order.payment],
      price && 'Вартість букета: ' + price + ' грн',
      delivery && (d.deliveryFee ? 'Доставка: ' + d.deliveryFee + ' грн' : 'Вартість доставки не вказана'),
      sum !== null && 'Разом: ' + sum / 100 + ' грн',
      order.advance != null && 'Передоплата: ' + order.advance + ' грн',
      sum !== null && 'До сплати: ' + (order.payment === 'paid' ? 0 : Math.max(0, sum - Math.round((order.advance ?? 0) * 100)) / 100) + ' грн',
      d.internalNote && 'Внутрішня примітка: ' + d.internalNote,
      d.consent === 'yes' && 'Згода на обробку даних: так',
    ];
    const send = async (method: string, body: FormData) => {
      body.set('chat_id', chat);
      body.set('protect_content', 'true');
      const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
        method: 'POST', body, signal: AbortSignal.timeout(5000),
      });
      if (!response.ok || !(await response.json()).ok) {outcome='error '+response.status;throw Error('Telegram');}
    };
    const chunks = [header];
    for (const line of lines) {
      if (!line) continue;
      if (chunks[chunks.length - 1].length + line.length > 3950) chunks.push(header + ' · продовження');
      chunks[chunks.length - 1] += '\n' + line;
    }
    const jpeg=d.bouquetPhoto?.startsWith('data:image/jpeg;base64,') ?
      new Blob([Uint8Array.from(Buffer.from(d.bouquetPhoto.split(',')[1],'base64'))],{type:'image/jpeg'}):null;
    const label='Відкрити замовлення в адмінпанелі';
    const image=jpeg||await samplePhoto(sample);
    const combined=image && chunks.length===1 && chunks[0].length+2+label.length<=1024;
    for(const [index,text] of chunks.entries()){
      const last=index===chunks.length-1;
      const content=last?text+'\n\n'+label:text;
      const entities=JSON.stringify([{type:'text_link',offset:text.length+2,length:label.length,
        url:'https://orders.kvitka.lviv.ua/admin?order='+order.id+'&do=details'}]);
      if(combined&&image){
        const photo=new FormData();
        if(jpeg)photo.set('photo',jpeg,'bouquet.jpg');else if(image)photo.set('photo',image);
        photo.set('caption',content);
        photo.set('caption_entities',entities);
        try{await send('sendPhoto',photo);continue}
        catch{console.error('Telegram photo failed, falling back to text');outcome='sent'}
      }
      const body=new FormData();
      body.set('text',content);
      if(last)body.set('entities',entities);
      body.set('link_preview_options',JSON.stringify({is_disabled:true}));
      await send('sendMessage',body);
    }
    if(image&&!combined){
      const photo=new FormData();
      if(jpeg)photo.set('photo',jpeg,'bouquet.jpg');else if(image)photo.set('photo',image);
      photo.set('caption',header);
      try{await send('sendPhoto',photo)}catch(error){if(jpeg)throw error;outcome='sent'}
    }
  } catch { if(outcome==='sent')outcome='error';console.error('Telegram delivery unavailable', order.order_number,outcome); }
  if(useFirestore)await notificationState(order.id,outcome).catch(()=>console.error('Telegram state unavailable',order.order_number));
  if(outcome!=='sent')return;
}

export async function POST(request: Request) {
  if(new URL(request.url).searchParams.get('hook')==='instagram')return withFirestoreIdentity(request,()=>direct(request));
  return withFirestoreIdentity(request, () => updateOrders(request));
}


async function ownerAccess(body:{action:string,email?:unknown,code?:unknown,remember?:boolean}) {
  const secret=process.env.KVITKA_ADMIN_SECRET;
  const config=process.env.KVITKA_OWNER_RECOVERY;
  const unavailable=()=>json({error:'Пошта тимчасово недоступна. Спробуйте пізніше або скористайтеся ключем.'},503);
  if(!config||!secret||secret.length<32)return unavailable();
  const {key,email}=JSON.parse(config);
  if(!key||!email)return unavailable();
  const sending=body.action==='ownerMail';
  const invalid=()=>json({error:'Перевірте адресу та посилання. Якщо воно вже використане або застаріло, замовте нове.'},400);
  if(typeof body.email!=='string'||body.email.trim().toLowerCase()!==email)return sending?json({success:true}):invalid();
  if(!sending&&(typeof body.code!=='string'||!body.code||body.code.length>2048))return invalid();
  if(sending){
    if(!await reserveOwnerMail())return json({error:'Зачекайте дві хвилини між запитами. Максимум 5 листів за 24 години.'},429);
  }
  try{
    const method=sending?'sendOobCode':'signInWithEmailLink';
    const result=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+method+'?key='+encodeURIComponent(key),{
      method:'POST',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json','X-Firebase-Locale':'uk'},
      body:JSON.stringify(sending?{requestType:'EMAIL_SIGNIN',email,continueUrl:'https://orders.kvitka.lviv.ua/app',canHandleCodeInApp:true}:{email,oobCode:body.code})
    });
    if(!result.ok)return sending?unavailable():invalid();
    if(sending)return json({success:true});
    const verified=await result.json();
    if(!verified.idToken||!verified.localId||verified.email!==email)return invalid();
    return issueSession(json({success:true}),secret,body.remember===true);
  }catch{return unavailable()}
}

async function updateOrders(request: Request) {
  if (request.headers.get('x-kvitka-request') !== '1') return badRequest();
  try {
    const raw = await request.text();
    if (raw.length > (isAdmin(request) ? 110000 : 12000)) return badRequest();
    let body;
    try { body = JSON.parse(raw); } catch { return badRequest(); }
    if (!body || typeof body !== 'object') return badRequest();
    const { action, token, id, revision } = body;
    if(action==='ownerMail'||action==='ownerLogin')return await ownerAccess(body);
    if (action === 'prefill') {
      if (typeof token !== 'string' || !uuid.test(token)) return badRequest();
      const order = useFirestore ? await firestoreDraft(token) : (await database<Pick<Order, 'details'>[]>(
        'flower_orders?select=details&stage=eq.draft&archived=eq.false&share_token=eq.' + token,
      ))[0];
      if (order) {
        const details = { ...order.details };
        delete details.internalNote;
        delete details.consent;
        return json({ details });
      }
      return json({ error: 'Посилання недійсне або замовлення вже надіслано.' }, 404);
    }
    if (action === 'login') {
      const secret = process.env.KVITKA_ADMIN_SECRET;
      if (!secret || secret.length < 32) return json({ error: 'Вхід ще не налаштовано.' }, 503);
      if (typeof body.password !== 'string' || !safeEqual(body.password, secret)) {
        return json({ error: 'Невірний ключ доступу.' }, 401);
      }
      return issueSession(json({success:true}),secret,body.remember===true);
    }
    if (action === 'logout') {
      const response = json({ success: true });
      response.cookies.set(cookieName, '', { maxAge: 0, path: '/', secure: true, httpOnly: true, sameSite: 'strict' });
      return response;
    }
    const details = cleanDetails(body.details);
    if(details.recipientPhone&&!validPhone(details.recipientPhone)&&body.draft!==true)
      return json({error:'Перевірте телефон отримувача. Потрібно щонайменше 7 цифр.'},400);
    if (action === 'submit') {
      if(details.date && details.date<new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Kyiv'}).format(new Date()))
        return json({error:'Оберіть сьогоднішню або майбутню дату.'},400);
      if (!valid(details) || (token && (typeof token !== 'string' || !uuid.test(token)))) return badRequest();
      if (details.budgetMin && details.budgetMax && Number(details.budgetMin) > Number(details.budgetMax)) return badRequest();
      delete details.internalNote;
      delete details.deliveryFee;
      delete details.orderTotal;
      delete details.bouquetPhoto;
      if (token) {
        const draftQuery = 'flower_orders?stage=eq.draft&archived=eq.false&share_token=eq.' + token;
        const draft = useFirestore ? await firestoreDraft(token) : (await database<Pick<Order, 'details' | 'revision'>[]>(draftQuery + '&select=details,revision'))[0];
        if (!draft) return json({ error: 'Посилання недійсне або замовлення вже надіслано.' }, 409);
        const { orderTotal, bouquetPhoto, deliveryFee, internalNote } = draft.details;
        if (internalNote) details.internalNote = internalNote;
        if (deliveryFee && details.method === 'delivery') details.deliveryFee = deliveryFee;
        if (orderTotal) details.orderTotal = orderTotal;
        if (bouquetPhoto) details.bouquetPhoto = bouquetPhoto;
        const update = { details, stage: 'new', share_token: null, seen: false } as const;
        const updated = useFirestore && 'id' in draft && typeof draft.id === 'string'
          ? await firestoreUpdate(draft.id, draft.revision, order => order.stage === 'draft' && order.share_token === token, update)
          : (await database<Order[]>(draftQuery + '&revision=eq.' + draft.revision, 'PATCH', update))[0];
        if (!updated) return json({ error: 'Посилання недійсне або замовлення вже надіслано.' }, 409);
        await notifyTelegram(updated);
      } else {
        if (typeof id !== 'string' || !uuid.test(id)) return badRequest();
        const input = { id, details, channel: body.channel === 'instagram' ? 'instagram' : 'website' } as const;
        if (useFirestore) await firestoreCreate(input, notifyTelegram);
        else await database<Order[]>('flower_orders?on_conflict=id', 'POST', input).then(rows => rows[0] && notifyTelegram(rows[0])).catch(error => {
          if (!(error instanceof Error) || error.message !== 'Storage status 409') throw error;
        });
      }
      return json({ success: true });
    }
    if (!isAdmin(request)) return json({ error: 'Увійдіть у кабінет.' }, 401);
    if(action==='retryTelegram'&&useFirestore&&typeof id==='string'&&uuid.test(id)){
      const found=await lookupOrder(id) as (Order & {notification?:string})|undefined;
      if(!found||!found.notification||found.notification==='sent')return badRequest();
      await notifyTelegram(found);
      return json({success:true});
    }
    if (action === 'clearHistory') {
      if (![0, 30, 90, 180, 365].includes(body.days)) return badRequest();
      return json({ removed: useFirestore ? await firestoreClearHistory(body.days) :
        await database<number>('rpc/clear_flower_order_history', 'POST', { retention_days: body.days }) });
    }
    const payment = option(body.payment, payments, 'unpaid');
    const advance = payment === 'partial' ? Number(body.advance) : null;
    if ((action === 'create' || action === 'update' || action === 'payment') && advance !== null &&
      (!Number.isFinite(advance) || advance <= 0 || advance > 9999999999.99 ||
        Math.abs(advance * 100 - Math.round(advance * 100)) > 0.0001)) return badRequest();
    if (action === 'create') {
      const draft = body.draft === true;
      if (!draft && !valid(details)) return badRequest();
      const input: Partial<Order> & Pick<Order, 'details'> = {
        details, stage: draft ? 'draft' : 'new', share_token: draft ? randomUUID() : null,
        channel: option(body.channel, channels, 'unknown'),
        customer_type: option(body.customer_type, customerTypes, 'unknown'), seen: true, payment, advance,
      };
      const order = useFirestore ? await firestoreCreate({ ...input, id: randomUUID() }) :
        (await database<Order[]>('flower_orders', 'POST', input))[0];
      if (!draft) await notifyTelegram(order);
      return json({ order });
    }
    if (typeof id !== 'string' || !uuid.test(id) || !Number.isSafeInteger(revision) || revision < 0) return badRequest();
    let target = 'flower_orders?archived=eq.false&id=eq.' + id + '&revision=eq.' + revision;
    if (action === 'delete') {
      const removed = useFirestore ? await firestoreUpdate(id, revision, () => true) : (await database<Order[]>(target, 'DELETE'))[0];
      return removed ? json({ success: true }) : json({ error: 'Замовлення вже змінилося. Оновіть список.' }, 409);
    }
    let update: Partial<Order>;
    let allowed: (order: Order) => boolean = () => true;
    if (action === 'update') {
      if(['orderTotal','deliveryFee'].some(k=>body.details?.[k] && !details[k as keyof Details] && (k!=='deliveryFee'||details.method==='delivery')))
        return json({error:'Перевірте суми букета та доставки. Вкажіть до двох цифр після коми.'},400);
      const stage = option(body.stage, stages, 'new');
      if (stage === 'draft') {
        target += '&stage=eq.draft';
        allowed = order => order.stage === 'draft';
      }
      if (stage !== 'draft' && stage !== 'cancelled' && !valid(details)) return badRequest();
      update = {
        details, stage, payment, advance, seen: body.seen === true,
        channel: option(body.channel, channels, 'unknown'),
        customer_type: option(body.customer_type, customerTypes, 'unknown'),
        ...(stage !== 'draft' ? { share_token: null } : {}),
      };
    } else if (action === 'confirm') {
      allowed = order => order.stage === 'new';
      update = {stage:'confirmed',seen:true};
    } else if (action === 'payment') {
      if (body.payment !== payment) return badRequest();
      update = { payment, advance };
    } else if (action === 'markSeen' || action === 'complete' || action === 'cancel') {
      target += '&stage=in.(new,confirmed,completed,cancelled)';
      if (action === 'complete') target += '&stage=neq.cancelled';
      allowed = order => order.stage !== 'draft' && (action !== 'complete' || order.stage !== 'cancelled');
      update = action === 'markSeen' ? { seen: body.seen === true } :
        { stage: action === 'complete' ? 'completed' : 'cancelled', share_token: null };
    } else {
      return badRequest();
    }
    const order = useFirestore ? await firestoreUpdate(id, revision, allowed, update) :
      (await database<Order[]>(target, 'PATCH', update))[0];
    if (!order) return json({ error: 'Замовлення вже змінилося. Оновіть список і повторіть дію.' }, 409);
    return json({ order });
  } catch (error) {
    if(error instanceof StockConflict)return json({error:error.message},409);
    return json({ error: 'Не вдалося зберегти дані. Спробуйте ще раз.' }, 503);
  }
}
