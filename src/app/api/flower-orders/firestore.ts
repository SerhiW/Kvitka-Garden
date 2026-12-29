// This server-only adapter exchanges Vercel workload identity for short-lived Firestore access.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import type { Order } from '../../flower-order-fields';
import type { Daily } from '../../OrderDashboard';

type Value = { nullValue: null } | { stringValue: string } | { booleanValue: boolean } |
  { integerValue: string } | { doubleValue: number } | { mapValue: { fields: Fields } };
type Fields = Record<string, Value>;
type Document = { name: string; fields?: Fields; updateTime: string };
type Condition = { exists: boolean } | { updateTime: string };
type Write = {
  update?: { name: string; fields: Fields };
  updateMask?: { fieldPaths: string[] };
  updateTransforms?: { fieldPath: string; increment: Value }[];
  delete?: string;
  currentDocument?: Condition;
};
type NewOrder = Partial<Order> & Pick<Order, 'id' | 'details'>;
type Metric = Omit<Daily, 'sales'> & { sales_cents: number };

const orders = 'flowerOrders';
const metrics = 'flowerOrderMetrics';
const sequence = 'flowerOrderSettings/sequence';
const datastoreScope = 'https://www.googleapis.com/auth/datastore';
const kyiv = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' });
const requestIdentity = new AsyncLocalStorage<string>();
let cachedToken: { identityHash: string; value: string; expiresAt: number } | undefined;

export function withFirestoreIdentity<T>(request: Request, run: () => T): T {
  return requestIdentity.run(request.headers.get('x-vercel-oidc-token') ?? '', run);
}

function value(data: unknown): Value {
  if (data === null) return { nullValue: null };
  if (typeof data === 'string') return { stringValue: data };
  if (typeof data === 'boolean') return { booleanValue: data };
  if (typeof data === 'number') return Number.isSafeInteger(data) ? { integerValue: String(data) } : { doubleValue: data };
  if (typeof data === 'object' && data) return { mapValue: { fields: encode(data) } };
  throw new Error('Unsupported Firestore value');
}

function encode(data: object): Fields {
  return Object.fromEntries(Object.entries(data).filter(([, item]) => item !== undefined).map(([key, item]) => [key, value(item)]));
}

function decode(fields: Fields = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, item]) => {
    if ('mapValue' in item) return [key, decode(item.mapValue.fields)];
    if ('integerValue' in item) return [key, Number(item.integerValue)];
    return [key, Object.values(item)[0]];
  }));
}

function root() {
  const project = process.env.KVITKA_FIREBASE_PROJECT_ID;
  if (!project || !/^[a-z][a-z0-9-]+$/.test(project)) throw new Error('Firestore project missing');
  return 'projects/' + project + '/databases/(default)/documents';
}

async function accessToken() {
  const identity = requestIdentity.getStore() || process.env.VERCEL_OIDC_TOKEN;
  const provider = process.env.KVITKA_FIREBASE_IDENTITY_PROVIDER;
  const email = process.env.KVITKA_FIREBASE_CLIENT_EMAIL;
  if (!identity || !provider || !email) throw new Error('Firestore federation configuration missing');
  const identityHash = createHash('sha256').update(identity).digest('hex');
  if (cachedToken?.identityHash === identityHash && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const response = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      audience: provider,
      grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
      requested_token_type: 'urn:ietf:params:oauth:token-type:access_token',
      subject_token: identity,
      subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
      scope: 'https://www.googleapis.com/auth/cloud-platform',
    }),
  });
  if (!response.ok) throw new Error('Firestore federation exchange failed');
  const { access_token } = await response.json() as { access_token: string };
  const credentials = await fetch('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + encodeURIComponent(email) + ':generateAccessToken', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: [datastoreScope], lifetime: '600s' }),
  });
  if (!credentials.ok) throw new Error('Firestore service account authorization failed');
  const token = await credentials.json() as { accessToken: string; expireTime: string };
  cachedToken = { identityHash, value: token.accessToken, expiresAt: Date.parse(token.expireTime) };
  return cachedToken.value;
}

async function request(path: string, body?: object) {
  return fetch('https://firestore.googleapis.com/v1/' + root() + path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + await accessToken(), 'Content-Type': 'application/json' },
    cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
}

async function get(path: string): Promise<Document | undefined> {
  const response = await request('/' + path);
  if (response.status === 404) return;
  if (!response.ok) throw new Error('Firestore read failed');
  return response.json();
}

async function query(collectionId: string, field?: string, match?: string): Promise<Document[]> {
  const response = await request(':runQuery', { structuredQuery: {
    from: [{ collectionId }],
    ...(field && match ? {
      where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: value(match) } }, limit: 1,
    } : {}),
  } });
  if (!response.ok) throw new Error('Firestore query failed');
  const rows = await response.json() as { document?: Document }[];
  return rows.flatMap(row => row.document ? [row.document] : []);
}

async function commit(writes: Write[]) {
  const response = await request(':commit', { writes });
  if (response.ok) return true;
  const error = await response.json().catch(() => ({}));
  if (['ABORTED', 'FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND'].includes(error.error?.status)) return false;
  throw new Error('Firestore write failed');
}

const asOrder = (doc: Document) => decode(doc.fields) as Order;
const updateTime = (doc: Document): Condition => ({ updateTime: doc.updateTime });
const documentName = (path: string) => root() + '/' + path;

function metric(order?: Order): Metric | undefined {
  if (!order || order.stage === 'draft' || !order.created_at) return;
  const { details, stage, channel, customer_type } = order;
  const priced = stage === 'completed' && Boolean(details.orderTotal) ? 1 : 0;
  return {
    day: details.date || kyiv.format(new Date(order.created_at)),
    hour: details.time?.slice(0, 2) ?? '', stage, channel, customer_type,
    method: details.method ?? '', orders: 1, priced,
    sales_cents: priced ? Math.round(Number(details.orderTotal) * 100) + Math.round(Number(details.deliveryFee ?? 0) * 100) : 0,
  };
}

function metricWrites(before?: Order, after?: Order): Write[] {
  const changes = new Map<string, Metric>();
  for (const [order, sign] of [[before, -1], [after, 1]] as const) {
    const row = metric(order);
    if (!row) continue;
    const { orders, priced, sales_cents, ...dimensions } = row;
    const id = createHash('sha256').update(JSON.stringify(dimensions)).digest('hex');
    const prior = changes.get(id);
    changes.set(id, { ...dimensions, orders: (prior?.orders ?? 0) + sign * orders,
      priced: (prior?.priced ?? 0) + sign * priced, sales_cents: (prior?.sales_cents ?? 0) + sign * sales_cents });
  }
  return [...changes].flatMap(([id, { orders, priced, sales_cents, ...dimensions }]) => {
    if (!orders && !priced && !sales_cents) return [];
    return [{
      update: { name: documentName(metrics + '/' + id), fields: encode(dimensions) },
      updateMask: { fieldPaths: Object.keys(dimensions) },
      updateTransforms: Object.entries({ orders, priced, sales_cents }).map(([fieldPath, amount]) => ({
        fieldPath, increment: value(amount),
      })),
    }];
  });
}

// Compare-and-set prevents simultaneous requests on different server instances.
export async function reserveOwnerMail(now=Date.now()){
  const path='flowerOrderSettings/recovery';
  const doc=await get(path);
  const last=decode(doc?.fields);
  const recent=Object.values(last).map(Number).filter(t=>t>now-86400000);
  if(recent.length>=5||recent.some(t=>now-t<120000))return false;
  const times=Object.fromEntries([...recent,now].map((time,i)=>['t'+i,time]));
  return commit([{update:{name:documentName(path),fields:encode(times)},
    currentDocument:doc?updateTime(doc):{exists:false}}]);
}

export async function firestoreOrders() {
  return (await query(orders)).map(asOrder).sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

export async function firestoreStats(): Promise<Daily[]> {
  return (await query(metrics)).map(doc => {
    const { sales_cents, ...row } = decode(doc.fields) as Metric;
    return { ...row, sales: sales_cents / 100 };
  }).filter(row => row.orders > 0);
}

export async function firestoreDraft(token: string) {
  const [doc] = await query(orders, 'share_token', token);
  const order = doc && asOrder(doc);
  return order?.stage === 'draft' ? order : undefined;
}

export async function firestoreCreate(input: NewOrder, onCreated?: (order: Order) => Promise<void>) {
  const name = documentName(orders + '/' + input.id);
  for (let attempt = 0; attempt < 12; attempt++) {
    const existing = await get(orders + '/' + input.id);
    if (existing) return asOrder(existing);
    const counter = await get(sequence);
    const orderNumber = Number(decode(counter?.fields).last ?? 0) + 1;
    const order: Order = {
      revision: 0, created_at: new Date().toISOString(), order_number: orderNumber,
      stage: 'new', payment: 'unpaid', advance: null, seen: false, share_token: null,
      channel: 'unknown', customer_type: 'unknown', ...input,
    };
    const stock = await stockChanges(undefined,order);
    photoLifetime(order);
    if(order.stage==='new')Object.assign(order,{notification:'pending'});
    const committed = await commit([
      ...stock,
      { update: { name, fields: encode(order) }, currentDocument: { exists: false } },
      { update: { name: documentName(sequence), fields: encode({ last: orderNumber }) },
        currentDocument: counter ? updateTime(counter) : { exists: false } },
      ...metricWrites(undefined, order),
    ]);
    if (committed) {
      await onCreated?.(order);
      return order;
    }
  }
  throw new Error('Order number contention');
}

export async function firestoreUpdate(
  id: string, revision: number, allowed: (order: Order) => boolean, patch?: Partial<Order>,
) {
  const doc = await get(orders + '/' + id);
  if (!doc) return;
  const before = asOrder(doc);
  if (before.revision !== revision || !allowed(before)) return;
  // Only explicit deletion closes a gap. History cleanup bypasses this path.
  if (!patch && before.order_number != null) {
    const removedNumber = before.order_number;
    const counter = await get(sequence);
    const last = Number(decode(counter?.fields).last ?? 0);
    if (!counter || last < removedNumber) return;
    const writes: Write[] = [
      { delete: doc.name, currentDocument: updateTime(doc) },
      { update: { name: documentName(sequence), fields: encode({ last: last - 1 }) }, currentDocument: updateTime(counter) },
      ...metricWrites(before), ...await stockChanges(before),
    ];
    for (const item of await query(orders)) {
      const next = asOrder(item);
      if (next.order_number == null || next.order_number <= removedNumber) continue;
      writes.push({
        update: { name: item.name, fields: encode({ order_number: next.order_number - 1, revision: next.revision + 1 }) },
        updateMask: { fieldPaths: ['order_number', 'revision'] }, currentDocument: updateTime(item),
      });
    }
    if (await commit(writes)) return before;
    return;
  }
  const after = patch && { ...before, ...patch, revision: revision + 1 };
  const stock = await stockChanges(before,after);
  if(after)photoLifetime(after,before);
  if(before.stage==='draft'&&after?.stage==='new')Object.assign(after,{notification:'pending',submitted_at:new Date().toISOString()});
  const write = after ? { update: { name: doc.name, fields: encode(after) } } : { delete: doc.name };
  if (await commit([...stock, { ...write, currentDocument: updateTime(doc) }, ...metricWrites(before, after)])) return after ?? before;
}

export async function firestoreClearHistory(days: number) {
  const today = new Date(kyiv.format(new Date()) + 'T00:00:00Z');
  today.setUTCDate(today.getUTCDate() - days);
  const cutoff = today.toISOString().slice(0, 10);
  const candidates = (await query(orders)).filter(doc => {
    const order = asOrder(doc);
    const row = metric(order);
    return row && ['completed', 'cancelled'].includes(row.stage) && row.day < cutoff;
  });
  let removed = 0;
  for (let offset = 0; offset < candidates.length; offset += 100) {
    const writes = candidates.slice(offset, offset + 100).map(doc => ({ delete: doc.name, currentDocument: updateTime(doc) }));
    if (await commit(writes)) removed += writes.length;
    else for (const write of writes) if (await commit([write])) removed++;
  }
  return removed;
}

// A single conditional commit changes inventory, order and counters together.
type Stock = import('../../shelf').Bouquet & { reservedAt?: number; owner?: string; soldAt?: number; publishedAt?:number; exposedMs?:number; visibleSince?:number };
const shelfPath = 'storefront/bouquets';
const reportPath = 'bouquetReports';
const fiveDays = 5 * 86400000;
function reportWrite(b: Stock, increments: Record<string, number> = {}): Write {
  const fields = { id:b.id, description:b.description, created:b.created, price:b.price, sold:b.soldAt || 0,exposedMs:b.exposedMs??Math.max(0,(b.reservedAt??b.changed)-(b.publishedAt??b.created)) };
  return {update:{name:documentName(reportPath+'/'+b.id),fields:encode(fields)},updateMask:{fieldPaths:Object.keys(fields)},
    ...(Object.keys(increments).length ? {updateTransforms:Object.entries(increments).map(([fieldPath,n])=>({fieldPath,increment:value(n)}))}:{})};
}
function stockWrite(doc:Document, list:Stock[]):Write {
  return {update:{name:doc.name,fields:encode(Object.fromEntries(list.map(b=>['b'+b.id,b])))},currentDocument:updateTime(doc)};
}
type WithPhoto=Order & {photoUntil?:number;stockId?:string};
const dayMs=86400000;

async function thumbnail(url:string){
  try{
    const image=new URL(url);
    if(image.origin!=='https://res.cloudinary.com'||!image.pathname.startsWith('/'+process.env.CLOUDINARY_CLOUD_NAME?.trim()+'/image/upload/'))return;
    const res=await fetch(image,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(3000)});
    if(!res.ok||!res.headers.get('content-type')?.startsWith('image/'))return;
    const bytes=Buffer.from(await res.arrayBuffer());
    const sharp=(await import('sharp')).default;
    const small=await sharp(bytes,{limitInputPixels:16000000}).rotate()
      .resize(360,420,{fit:'inside',withoutEnlargement:true}).jpeg({quality:68}).toBuffer();
    if(small.length<=24000)return 'data:image/jpeg;base64,'+small.toString('base64');
    const tiny=await sharp(small).resize(220,260,{fit:'inside'}).jpeg({quality:55}).toBuffer();
    if(tiny.length<=24000)return 'data:image/jpeg;base64,'+tiny.toString('base64');
  }catch{console.warn('Bouquet preview unavailable')}
}

function photoLifetime(after:WithPhoto,before?:WithPhoto){
  const now=Date.now();
  if(before?.photoUntil && before.photoUntil<=now){
    delete after.details.bouquetPhoto;
    delete after.photoUntil;
    return;
  }
  if(!after.details.bouquetPhoto){delete after.photoUntil;return}
  if(before?.stage===after.stage && before.photoUntil)return;
  if(after.stage==='completed'||after.stage==='cancelled')after.photoUntil=now+7*dayMs;
  else if(after.stockId)after.photoUntil=before?.photoUntil??(now+4*dayMs);
  else delete after.photoUntil;
}

// Optimistic concurrency prevents cleanup overwriting a simultaneous edit.
export async function clearOrderPhotos(now=Date.now()){
  const response=await request(':runQuery',{structuredQuery:{from:[{collectionId:orders}],
    where:{fieldFilter:{field:{fieldPath:'photoUntil'},op:'LESS_THAN_OR_EQUAL',value:value(now)}},limit:200}});
  if(!response.ok)throw Error('Photo cleanup failed');
  const docs=(await response.json() as {document?:Document}[]).flatMap(row=>row.document?[row.document]:[]);
  const writes:Write[]=[];
  for(const doc of docs){
    const order:WithPhoto=asOrder(doc);
    if(!order.photoUntil||order.photoUntil>now)continue;
    delete order.details.bouquetPhoto;
    delete order.photoUntil;
    order.revision++;
    writes.push({update:{name:doc.name,fields:encode(order)},currentDocument:updateTime(doc)});
  }
  let removed=0;
  for(let i=0;i<writes.length;i+=50){
    const batch=writes.slice(i,i+50);
    if(await commit(batch))removed+=batch.length;
    else for(const w of batch)if(await commit([w]))removed++;
  }
  return removed;
}

export class StockConflict extends Error {}
async function stockChanges(before?: Order, after?: Order):Promise<Write[]> {
  const active=(o?:Order)=>!!o && ['new','confirmed'].includes(o.stage);
  const acquiring=active(after)&&!active(before);
  const releasing=active(before)&&!active(after);
  if(!acquiring&&!releasing)return [];
  const source=acquiring?after:before;
  const match=source?.details.bouquet?.match(/^Вітрина №([a-f0-9]{8})\s*•\s*(\d+)\s*грн/i);
  const linked=(before as (Order & {stockId?:string})|undefined)?.stockId;
  if(!match&&!linked){
    if(acquiring&&/^Вітрина\s*№/i.test(source?.details.bouquet||''))throw new StockConflict('Відкрийте букет на вітрині повторно.');
    return [];
  }
  const doc=await get(shelfPath);
  const list=Object.values(decode(doc?.fields)) as Stock[];
  const candidates=list.filter(b=>linked?b.id===linked:b.id.slice(0,8).toLowerCase()===match?.[1].toLowerCase());
  const b=candidates[0],now=Date.now();
  if(acquiring&&after){
    if(!doc||candidates.length!==1||b.status!=='В наявності')throw new StockConflict('Цей букет уже недоступний. Оберіть інший букет на вітрині.');
    if(match&&Number(match[2])!==b.price)throw new StockConflict('Ціна змінилася. Відкрийте букет на вітрині ще раз.');
    Object.assign(after,{stockId:b.id,photoUntil:now+4*dayMs});
    const preview=await thumbnail(b.photo);
    if(preview)after.details.bouquetPhoto=preview;
    else console.warn('No stock preview for order',after.order_number);
    after.details.orderTotal=String(b.price);
    b.exposedMs=(b.exposedMs??0)+Math.max(0,now-(b.visibleSince??b.publishedAt??b.created));
    delete b.visibleSince;
    Object.assign(b,{owner:after.id,reservedAt:now,changed:now,status:'Резерв'});
    return [stockWrite(doc,list),reportWrite(b,{orders:1})];
  }
  if(!doc||!b||!before||b.owner!==before.id||b.status!=='Резерв')return [];
  const deadline=(b.reservedAt??b.changed)+fiveDays;
  const sold=after?.stage==='completed'||now>=deadline;
  b.exposedMs??=Math.max(0,(b.reservedAt??b.changed)-(b.publishedAt??b.created));
  if(!sold)b.visibleSince=now;
  b.status=sold?'Продано':'В наявності';b.changed=sold?Math.min(now,deadline):now;
  if(sold)b.soldAt=b.changed;
  delete b.owner;delete b.reservedAt;
  return [stockWrite(doc,list),reportWrite(b,sold?{}:{orders:-1})];
}
export async function expireStock(){
  const doc=await get(shelfPath);if(!doc)return;
  const list=Object.values(decode(doc.fields)) as Stock[],writes:Write[]=[];
  for(const b of list){
    const deadline=(b.reservedAt??b.changed)+fiveDays;
    if(b.status!=='Резерв'||Date.now()<deadline)continue;
    b.exposedMs??=Math.max(0,(b.reservedAt??b.changed)-(b.publishedAt??b.created));
    b.status='Продано';b.changed=deadline;b.soldAt=deadline;delete b.owner;delete b.reservedAt;
    writes.push(reportWrite(b));
  }
  if(writes.length&&!await commit([stockWrite(doc,list),...writes]))throw new StockConflict('Оновіть вітрину.');
}
export async function recordViews(ids:string[]){
  const doc=await get(shelfPath);
  const items=Object.values(decode(doc?.fields)) as Stock[];
  const writes=items.filter(b=>b.status==='В наявності'&&ids.includes(b.id)).map(b=>({
    update:{name:documentName(reportPath+'/'+b.id),fields:encode({id:b.id,created:b.created,description:b.description,price:b.price})},updateMask:{fieldPaths:['id','created','description','price']},
    updateTransforms:[{fieldPath:'views',increment:value(1)}],
  }));
  if(writes.length)await commit(writes);
}
export async function bouquetReports(){
  const [docs,stock]=await Promise.all([query(reportPath),get(shelfPath)]);
  const rows=new Map(docs.map(doc=>[doc.name.split('/').pop(),decode(doc.fields)]));
  for(const b of Object.values(decode(stock?.fields)) as Stock[]){
    if(b.status==='deleting')continue;
    rows.set(b.id,{...rows.get(b.id),id:b.id,created:b.created,description:b.description,price:b.price,exposedMs:b.exposedMs,sold:b.soldAt||(b.status==='Продано'?b.changed:0)});
  }
  const data=[...rows.values()].filter(row=>row.id);
  const sales=data.filter(row=>Number(row.sold)>0);
  const duration=sales.map(row=>Number(row.sold)-Number(row.created)).filter(n=>Number.isFinite(n)&&n>=0);
  return {
    views:data.reduce((n,row)=>n+Number(row.views||0),0),
    orders:data.reduce((n,row)=>n+Math.max(0,Number(row.orders||0)),0),
    sold:sales.length,
    averageHours:duration.length?duration.reduce((a,b)=>a+b,0)/duration.length/3600000:null
  };
}
export async function notificationState(id:string,state:string){
  return commit([{update:{name:documentName(orders+'/'+id),fields:encode({notification:state})},updateMask:{fieldPaths:['notification']},currentDocument:{exists:true}}]);
}
export async function lookupOrder(id:string){const doc=await get(orders+'/'+id);return doc&&asOrder(doc)}

// Bounded replay protection. No handles, message content or contact details.
export async function claimDirect(key:string){
 const path='flowerOrderSettings/direct'+key[0];
 for(let i=0;i<4;i++){
  const doc=await get(path);
  const now=Date.now();
  const recent=Object.fromEntries(Object.entries(decode(doc?.fields)).filter(([,stamp])=>Number(stamp)>now-3600000));
  if(recent[key])return false;
  if(await commit([{update:{name:documentName(path),fields:encode({...recent,[key]:now})},currentDocument:doc?updateTime(doc):{exists:false}}]))return true;
 }
 throw Error('Direct state busy');
}
